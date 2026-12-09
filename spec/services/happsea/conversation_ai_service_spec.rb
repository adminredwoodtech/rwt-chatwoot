require 'rails_helper'

RSpec.describe Happsea::ConversationAiService do
  let(:conversation) { create(:conversation) }
  let(:actor) { create(:user) }
  let(:service) { described_class.new(conversation: conversation, actor: actor) }
  let(:base) { 'https://bridge.test' }
  let(:url) { "#{base}/api/conversations/#{conversation.display_id}" }

  around do |example|
    ClimateControl.modify(HAPPSEA_BRIDGE_INTERNAL_URL: base, HAPPSEA_BRIDGE_API_TOKEN: 'tok') { example.run }
  end

  it 'sends the bearer token and the acting user id as agent_id on pause' do
    stub = stub_request(:post, "#{url}/pause")
           .with(headers: { 'Authorization' => 'Bearer tok' }, body: { agent_id: actor.id }.to_json)
           .to_return(status: 200, body: '{}')
    service.pause
    expect(stub).to have_been_requested
  end

  it 'raises Unavailable for a non-hash body' do
    stub_request(:get, "#{url}/status").to_return(status: 200, body: '[1]')
    expect { service.status }.to raise_error(described_class::Unavailable)
  end

  it 'raises Unavailable on HTTP errors and protocol errors' do
    stub_request(:get, "#{url}/status").to_return(status: 500)
    expect { service.status }.to raise_error(described_class::Unavailable)
    stub_request(:get, "#{url}/status").to_raise(Net::HTTPBadResponse)
    expect { service.status }.to raise_error(described_class::Unavailable)
    stub_request(:get, "#{url}/status").to_raise(OpenSSL::SSL::SSLError)
    expect { service.status }.to raise_error(described_class::Unavailable)
  end

  it 'tells apart the AI being switched off' do
    stub_request(:post, "#{url}/resume").to_return(status: 409, body: '{"code":"AI_OFF"}')
    expect { service.resume }.to raise_error(described_class::AiOff)
    stub_request(:post, "#{url}/resume").to_return(status: 409, body: '{}')
    expect { service.resume }.to raise_error(an_instance_of(described_class::Unavailable))
  end

  it 'raises Unavailable when not configured' do
    ClimateControl.modify(HAPPSEA_BRIDGE_API_TOKEN: '') do
      expect { service.status }.to raise_error(described_class::Unavailable)
    end
  end
end
