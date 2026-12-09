require 'net/http'

# Server-only adapter for the AI pause/resume/status endpoints of the HappSea
# bridge. The bridge token stays on the server and never reaches the browser.
class Happsea::ConversationAiService
  class Unavailable < StandardError; end
  # The AI is switched off for every conversation, so none can be handed back to it.
  AiOff = Class.new(Unavailable)

  def initialize(conversation:, actor:)
    @conversation = conversation
    @actor = actor
  end

  def status
    request(:get, 'status')
  end

  def pause
    request(:post, 'pause', { agent_id: @actor.id })
  end

  def resume
    request(:post, 'resume', {})
  end

  private

  def request(method, action, body = nil)
    uri = bridge_uri(action)
    response = perform(build_message(method, uri, body), uri)
    raise AiOff, 'The AI is switched off' if ai_off?(response)
    raise Unavailable, "Bridge returned HTTP #{response.code}" unless response.is_a?(Net::HTTPSuccess)

    parse_body(response)
  rescue JSON::ParserError, IOError, SystemCallError, Timeout::Error, SocketError, URI::InvalidURIError,
         Net::ProtocolError, Net::HTTPBadResponse, OpenSSL::SSL::SSLError => e
    raise Unavailable, "Bridge unavailable (#{e.class.name})"
  end

  def ai_off?(response)
    response.code == '409' && parse_body(response)['code'] == 'AI_OFF'
  end

  def bridge_uri(action)
    base = ENV.fetch('HAPPSEA_BRIDGE_INTERNAL_URL', '').chomp('/')
    raise Unavailable, 'Bridge is not configured' if base.blank? || bridge_token.blank?

    URI("#{base}/api/conversations/#{@conversation.display_id}/#{action}")
  end

  def bridge_token
    ENV.fetch('HAPPSEA_BRIDGE_API_TOKEN', '')
  end

  def build_message(method, uri, body)
    klass = method == :post ? Net::HTTP::Post : Net::HTTP::Get
    klass.new(uri).tap do |message|
      message['Authorization'] = "Bearer #{bridge_token}"
      message['Content-Type'] = 'application/json'
      message['X-Happsea-Actor'] = "chatwoot:#{@actor.id}"
      message.body = body.to_json if body
    end
  end

  def perform(message, uri)
    Net::HTTP.start(uri.hostname, uri.port, use_ssl: uri.scheme == 'https', open_timeout: 5, read_timeout: 15) do |http|
      http.request(message)
    end
  end

  def parse_body(response)
    parsed = JSON.parse(response.body.presence || '{}')
    raise Unavailable, 'Bridge returned an unexpected body' unless parsed.is_a?(Hash)

    parsed
  end
end
