require 'net/http'

# Server-only adapter for the AI pause/resume/status endpoints of the HappSea
# bridge. The bridge token stays on the server and never reaches the browser.
class Happsea::ConversationAiService
  class Unavailable < StandardError; end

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
    base = ENV.fetch('HAPPSEA_BRIDGE_INTERNAL_URL', '').chomp('/')
    token = ENV.fetch('HAPPSEA_BRIDGE_API_TOKEN', '')
    raise Unavailable, 'Bridge is not configured' if base.blank? || token.blank?

    uri = URI("#{base}/api/conversations/#{@conversation.display_id}/#{action}")
    message = method == :post ? Net::HTTP::Post.new(uri) : Net::HTTP::Get.new(uri)
    message['Authorization'] = "Bearer #{token}"
    message['Content-Type'] = 'application/json'
    message['X-Happsea-Actor'] = "chatwoot:#{@actor.id}"
    message.body = body.to_json if body
    response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: uri.scheme == 'https', open_timeout: 5, read_timeout: 15) do |http|
      http.request(message)
    end
    raise Unavailable, "Bridge returned HTTP #{response.code}" unless response.is_a?(Net::HTTPSuccess)

    parsed = JSON.parse(response.body.presence || '{}')
    raise Unavailable, 'Bridge returned an unexpected body' unless parsed.is_a?(Hash)

    parsed
  rescue JSON::ParserError, IOError, SystemCallError, Timeout::Error, SocketError, URI::InvalidURIError,
         Net::ProtocolError, Net::HTTPBadResponse, OpenSSL::SSL::SSLError => e
    raise Unavailable, "Bridge unavailable (#{e.class.name})"
  end
end
