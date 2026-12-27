class SessionsController < ApplicationController
  def new
    @next = safe_redirect_path(params[:next])
  end

  # Send the browser to the hosted sign-in page.
  def start
    # Kept in the session so the callback only accepts a sign-in that this
    # browser started.
    session[:authio_state] = SecureRandom.hex(32)
    session[:authio_next] = safe_redirect_path(params[:next])
    redirect_to Authio::Client.default.sign_in_url(
      redirect_url: auth_callback_url,
      state_nonce: session[:authio_state],
    ), allow_other_host: true
  end

  # Swap the one-time code for a token and start the app session.
  def callback
    state = session.delete(:authio_state)
    redirect_path = safe_redirect_path(session.delete(:authio_next))
    returned = params[:client_state_nonce].to_s
    unless state.present? && ActiveSupport::SecurityUtils.secure_compare(state, returned)
      return sign_in_failed
    end

    tokens = Authio::Client.default.exchange_code(
      code: params[:code].to_s,
      redirect_url: auth_callback_url,
      client_state_nonce: state,
    )
    token = tokens["access_token"]
    return sign_in_failed if Authio::Client.default.verify_token(token).nil?

    cookies[:authio_session] = {
      value: token,
      httponly: true,
      secure: request.ssl?,
      same_site: :lax,
      expires: 8.hours.from_now,
    }
    redirect_to redirect_path
  rescue Authio::Error => e
    logger.warn("Authio sign-in failed: #{e.message}")
    sign_in_failed
  end

  def destroy
    revoke_session(cookies[:authio_session])
    cookies.delete(:authio_session)
    redirect_to root_path
  end

  private

  def sign_in_failed
    redirect_to sign_in_path(failed: 1)
  end

  # End the Authio session too, so the next sign-in asks again.
  def revoke_session(token)
    return if token.blank?

    config = Authio.configuration
    uri = URI("#{config.effective_api_url}/v1/auth/sign-out")
    Net::HTTP.post(uri, "{}", {
      "Authorization" => "Bearer #{token}",
      "Content-Type" => "application/json",
      "X-Authio-Project" => config.project_id,
    })
  rescue StandardError => e
    logger.warn("Authio sign-out failed: #{e.class}")
  end

  def safe_redirect_path(value)
    candidate = value.to_s
    return "/dashboard" unless candidate.start_with?("/")
    return "/dashboard" if candidate.start_with?("//")
    return "/dashboard" if candidate.include?("\\") || candidate.match?(/[[:cntrl:]]/)

    candidate
  end
end
