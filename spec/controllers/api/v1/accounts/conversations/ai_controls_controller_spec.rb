require 'rails_helper'

RSpec.describe 'Conversation AI control API', type: :request do
  let(:account) { create(:account) }
  let(:conversation) { create(:conversation, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:service) { instance_double(Happsea::ConversationAiService) }

  before do
    create(:inbox_member, inbox: conversation.inbox, user: agent)
    allow(Happsea::ConversationAiService).to receive(:new).and_return(service)
  end

  def path(action = nil)
    base = "/api/v1/accounts/#{account.id}/conversations/#{conversation.display_id}/ai_control"
    action ? "#{base}/#{action}" : base
  end

  it 'requires authentication' do
    get path
    expect(response).to have_http_status(:unauthorized)
  end

  it 'returns only ai_active for status' do
    allow(service).to receive(:status).and_return({ 'ai_active' => false, 'secret' => 'x' })
    get path, headers: agent.create_new_auth_token, as: :json
    expect(response.parsed_body).to eq({ 'ai_active' => false })
  end

  it 'pauses and resumes through the service' do
    allow(service).to receive(:pause).and_return({})
    allow(service).to receive(:resume).and_return({})
    post path('pause'), headers: agent.create_new_auth_token, as: :json
    expect(response).to have_http_status(:no_content)
    post path('resume'), headers: agent.create_new_auth_token, as: :json
    expect(response).to have_http_status(:no_content)
  end

  it 'returns bad gateway when the bridge is unavailable' do
    allow(service).to receive(:status).and_raise(Happsea::ConversationAiService::Unavailable)
    get path, headers: agent.create_new_auth_token, as: :json
    expect(response).to have_http_status(:bad_gateway)
  end
end
