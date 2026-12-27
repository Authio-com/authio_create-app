Authio.configure do |config|
  # Tokens issued for any other project are refused.
  config.project_id = ENV.fetch("AUTHIO_PROJECT_ID")
  config.api_url = ENV.fetch("AUTHIO_API_URL", "https://identity.authio.com")
  config.sign_in_url = ENV.fetch("AUTHIO_SIGN_IN_URL", "https://lobby.authio.com")
  config.api_key = ENV.fetch("AUTHIO_SECRET_KEY", "")
end
