import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { chmod, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";
import prompts from "prompts";
import kleur from "kleur";

type Framework =
  | "nextjs"
  | "react-vite"
  | "vue-vite"
  | "express"
  | "hono"
  | "sveltekit"
  | "remix"
  | "laravel"
  | "rails"
  | "skip";

const FRAMEWORKS: { id: Framework; label: string; hint: string }[] = [
  { id: "nextjs", label: "Next.js 15 (App Router)", hint: "Recommended" },
  { id: "react-vite", label: "React + Vite (SPA)", hint: "Pure client-side, @useauthio/react" },
  { id: "vue-vite", label: "Vue 3 + Vite (SPA)", hint: "Pure client-side, @useauthio/vue" },
  { id: "sveltekit", label: "SvelteKit", hint: "Svelte 5 + Vite" },
  { id: "remix", label: "Remix", hint: "React + loaders/actions" },
  { id: "express", label: "Express", hint: "Classic Node API" },
  { id: "hono", label: "Hono", hint: "Edge-friendly Node API" },
  { id: "laravel", label: "Laravel 12", hint: "PHP 8.2+" },
  { id: "rails", label: "Rails 7.1", hint: "Ruby 3.2+" },
  { id: "skip", label: "Skip — just install the SDKs", hint: "Bring your own framework" },
];

const PROJECT_ID_PLACEHOLDER = "proj_REPLACE_ME";

// Where each starter's dev server receives a finished sign-in. Authio only
// returns people to addresses the project allows.
const CALLBACK_URLS: Partial<Record<Framework, string>> = {
  nextjs: "http://localhost:3000/api/auth/callback",
  "react-vite": "http://localhost:5173/auth/callback",
  "vue-vite": "http://localhost:5173/auth/callback",
  sveltekit: "http://localhost:5173/api/auth/callback",
  remix: "http://localhost:3000/auth/callback",
  laravel: "http://localhost:8000/auth/callback",
  rails: "http://localhost:3000/auth/callback",
};

interface CliArgs {
  name?: string;
  framework?: Framework;
  projectId?: string;
  yes?: boolean;
  skipPrechecks?: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const out: CliArgs = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--framework" && argv[i + 1]) {
      out.framework = argv[++i] as Framework;
    } else if (arg.startsWith("--framework=")) {
      out.framework = arg.slice("--framework=".length) as Framework;
    } else if (arg === "--publishable-key" && argv[i + 1]) {
      i++; // Accepted for older scripts. No starter needs one.
    } else if (arg === "--project-id" && argv[i + 1]) {
      out.projectId = argv[++i];
    } else if (arg.startsWith("--project-id=")) {
      out.projectId = arg.slice("--project-id=".length);
    } else if (arg === "--yes" || arg === "-y") {
      out.yes = true;
    } else if (arg === "--skip-prechecks") {
      out.skipPrechecks = true;
    } else if (!arg.startsWith("-") && !out.name) {
      out.name = arg;
    }
  }
  return out;
}

export async function run(argv: string[]): Promise<void> {
  const args = parseArgs(argv);

  console.log();
  console.log(kleur.bold().magenta("create-authio-app"));
  console.log(kleur.dim("  Scaffold a working app pre-wired to Authio."));
  console.log();

  let projectName = args.name;
  if (!projectName) {
    const r = await prompts({
      type: "text",
      name: "name",
      message: "Project name",
      initial: "my-authio-app",
      validate: (s: string) =>
        /^[a-z0-9._-]+$/.test(s) || "lowercase letters, numbers, dots, underscores, hyphens",
    });
    projectName = r.name as string | undefined;
    if (!projectName) {
      console.log(kleur.dim("aborted"));
      return;
    }
  }

  const targetDir = join(process.cwd(), projectName);
  if (existsSync(targetDir)) {
    const dir = await readdir(targetDir).catch(() => [] as string[]);
    if (dir.length > 0) {
      console.log(kleur.red(`error: ${projectName} already exists and is not empty`));
      process.exit(1);
    }
  } else {
    await mkdir(targetDir, { recursive: true });
  }

  let framework = args.framework;
  if (!framework && !args.yes) {
    const r = await prompts({
      type: "select",
      name: "framework",
      message: "Pick a framework",
      choices: FRAMEWORKS.map((f) => ({
        title: f.label,
        description: f.hint,
        value: f.id,
      })),
      initial: 0,
    });
    framework = r.framework as Framework | undefined;
    if (!framework) {
      console.log(kleur.dim("aborted"));
      return;
    }
  } else if (!framework) {
    framework = "nextjs";
  }

  if (!FRAMEWORKS.some((f) => f.id === framework)) {
    console.log(
      kleur.red(
        `error: unknown framework "${framework}". Supported: ${FRAMEWORKS.map(
          (f) => f.id,
        ).join(", ")}`,
      ),
    );
    process.exit(1);
  }

  if (!args.skipPrechecks) {
    const issue = checkPrerequisites(framework);
    if (issue) {
      console.log(kleur.red(`error: ${issue}`));
      console.log(
        kleur.dim(
          "  Re-run with --skip-prechecks if you have a non-standard install.",
        ),
      );
      process.exit(1);
    }
  }

  let projectId = args.projectId?.trim();
  if (!projectId && !args.yes) {
    const r = await prompts({
      type: "text",
      name: "id",
      message: "Authio project ID (proj_…)",
      initial: PROJECT_ID_PLACEHOLDER,
      hint: "Press Enter to use a placeholder; replace later in .env",
    });
    projectId = (r.id as string | undefined)?.trim();
  }
  projectId ||= PROJECT_ID_PLACEHOLDER;

  console.log();
  console.log(kleur.dim(`  Scaffolding ${kleur.bold(framework)} app at ${kleur.bold(projectName)}...`));

  const here = dirname(fileURLToPath(import.meta.url));
  // dist/index.js or src/index.ts -> templates/<framework>
  const templateRoot = join(here, "..", "templates", framework);

  await copyTemplate(templateRoot, targetDir, {
    "%PROJECT_NAME%": projectName,
    "%PROJECT_ID%": projectId,
    "%AUTHIO_API_URL%": "https://identity.authio.com",
    "%AUTHIO_SIGN_IN_URL%": "https://lobby.authio.com",
  });
  await writeEnvFile(targetDir);

  console.log();
  console.log(kleur.green("  ✓ done"));
  console.log();
  console.log(kleur.bold("  Next steps:"));
  console.log();
  console.log(`    ${kleur.cyan("cd")} ${projectName}`);
  printNextSteps(framework);

  console.log();
  if (projectId === PROJECT_ID_PLACEHOLDER) {
    console.log(
      `    ${kleur.yellow("→")} Put your project ID in ${kleur.bold(".env")}. Find it at ${kleur.cyan("https://dashboard.authio.com")}`,
    );
  }
  const callback = CALLBACK_URLS[framework];
  if (callback) {
    console.log(
      `    ${kleur.yellow("→")} Allow ${kleur.bold(callback)} at ${kleur.cyan("https://dashboard.authio.com/developer/redirects")}`,
    );
    if (framework === "react-vite" || framework === "vue-vite") {
      console.log(
        `    ${kleur.yellow("→")} Allow ${kleur.bold(new URL(callback).origin)} at ${kleur.cyan("https://dashboard.authio.com/developer/origins")}`,
      );
    }
  }
  console.log();
  console.log(`    ${kleur.dim("Docs:")} ${kleur.cyan("https://docs.authio.com")}`);
  console.log();
}

function printNextSteps(framework: Framework): void {
  switch (framework) {
    case "nextjs":
    case "react-vite":
    case "vue-vite":
    case "remix":
    case "sveltekit":
    case "express":
    case "hono":
      console.log(`    ${kleur.cyan("pnpm install")}     ${kleur.dim("# or npm install / yarn")}`);
      console.log(`    ${kleur.cyan("pnpm dev")}`);
      break;
    case "laravel":
      console.log(`    ${kleur.cyan("composer install")}`);
      console.log(`    ${kleur.cyan("php artisan key:generate")}`);
      console.log(`    ${kleur.cyan("php artisan serve")}`);
      break;
    case "rails":
      console.log(`    ${kleur.cyan("bundle install")}`);
      console.log(`    ${kleur.cyan("bin/rails server")}`);
      break;
    case "skip":
      break;
  }
}

function checkPrerequisites(framework: Framework): string | null {
  switch (framework) {
    case "nextjs":
    case "react-vite":
    case "vue-vite":
    case "express":
    case "hono":
    case "sveltekit":
    case "remix":
    case "skip":
      return checkNode();
    case "laravel":
      return checkPhp() ?? checkComposer();
    case "rails":
      return checkRuby() ?? checkBundler();
  }
}

function checkNode(): string | null {
  const major = Number(process.versions.node.split(".")[0]);
  if (!Number.isFinite(major) || major < 20) {
    return `Node.js 20+ required (you have ${process.versions.node}).`;
  }
  return null;
}

function checkPhp(): string | null {
  const out = tryExec("php -v");
  if (out === null) {
    return "PHP 8.2+ required. Install from https://www.php.net/downloads.";
  }
  const m = /PHP\s+(\d+)\.(\d+)/i.exec(out);
  if (!m) return null;
  const major = Number(m[1]);
  const minor = Number(m[2]);
  if (major < 8 || (major === 8 && minor < 2)) {
    return `PHP 8.2+ required (you have ${major}.${minor}).`;
  }
  return null;
}

function checkComposer(): string | null {
  if (tryExec("composer --version") === null) {
    return "Composer is required. Install from https://getcomposer.org/.";
  }
  return null;
}

function checkRuby(): string | null {
  const out = tryExec("ruby --version");
  if (out === null) {
    return "Ruby 3.2+ required. Install via rbenv / asdf / system package manager.";
  }
  const m = /ruby\s+(\d+)\.(\d+)/i.exec(out);
  if (!m) return null;
  const major = Number(m[1]);
  const minor = Number(m[2]);
  if (major < 3 || (major === 3 && minor < 2)) {
    return `Ruby 3.2+ required (you have ${major}.${minor}). Try \`rbenv install 3.3.0\`.`;
  }
  return null;
}

function checkBundler(): string | null {
  if (tryExec("bundle --version") === null) {
    return "Bundler is required. Run `gem install bundler`.";
  }
  return null;
}

function tryExec(cmd: string): string | null {
  try {
    return execSync(cmd, { stdio: ["ignore", "pipe", "ignore"] }).toString();
  } catch {
    return null;
  }
}

/**
 * Write a ready-to-use .env next to .env.example. The copy is ignored by git,
 * so it can hold real secrets; each GENERATE_ME becomes a random one.
 */
async function writeEnvFile(dir: string): Promise<void> {
  const example = await readFile(join(dir, ".env.example"), "utf-8");
  const env = example.replaceAll("GENERATE_ME", () =>
    randomBytes(64).toString("hex"),
  );
  await writeFile(join(dir, ".env"), env, { encoding: "utf-8", mode: 0o600 });
}

interface Substitutions {
  [token: string]: string;
}

async function copyTemplate(
  src: string,
  dst: string,
  subs: Substitutions,
): Promise<void> {
  if (!existsSync(src)) {
    throw new Error(`template not found: ${src}`);
  }
  const entries = await readdir(src);
  for (const entry of entries) {
    const srcPath = join(src, entry);
    // Templates ship `.gitignore` as `_gitignore` to avoid npm's pack stripping it,
    // and `package.json` as `package.json.template` to avoid pnpm tooling racing it.
    const renamed = entry === "_gitignore" ? ".gitignore" : entry.replace(/\.template$/, "");
    const dstPath = join(dst, renamed);
    const stats = await stat(srcPath);
    if (stats.isDirectory()) {
      await mkdir(dstPath, { recursive: true });
      await copyTemplate(srcPath, dstPath, subs);
      continue;
    }
    let contents = await readFile(srcPath, "utf-8");
    for (const [token, value] of Object.entries(subs)) {
      contents = contents.split(token).join(value);
    }
    await writeFile(dstPath, contents, "utf-8");
    // Keep bin/rails and artisan runnable.
    if (stats.mode & 0o100) await chmod(dstPath, 0o755);
    process.stdout.write(`    ${kleur.dim("created ")}${relative(process.cwd(), dstPath)}\n`);
  }
}
