require 'rails_helper'

RSpec.describe 'Conversation AI control API', type: :request do
  let(:account) { create(:account) }
  let(:conversation) { create(:conversation, account: account) }
  let(:agent) { create(:user, account: account, role: :agent) }
  let(:service) { instance_double(Happsea::ConversationAiService) }

  before do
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

  context 'when the agent has no access to the conversation inbox' do
    it 'refuses status and pause' do
      get path, headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:unauthorized)
      post path('pause'), headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:unauthorized)
    end
  end

  context 'when an AgentBot calls the API' do
    let(:agent_bot) { create(:agent_bot, account: account) }

    it 'is rejected before reaching the controller' do
      create(:agent_bot_inbox, agent_bot: agent_bot, inbox: conversation.inbox)
      post path('pause'), headers: { api_access_token: agent_bot.access_token.token }, as: :json
      expect(response).to have_http_status(:unauthorized)
    end
  end

  context 'when the agent can see the conversation' do
    before { create(:inbox_member, inbox: conversation.inbox, user: agent) }

    it 'returns only ai_active for status' do
      allow(service).to receive(:status).and_return({ 'ai_active' => false, 'secret' => 'x' })
      get path, headers: agent.create_new_auth_token, as: :json
      expect(response.parsed_body).to eq({ 'ai_active' => false })
    end

    it 'builds the service for the current user and pauses/resumes' do
      allow(service).to receive(:pause).and_return({})
      allow(service).to receive(:resume).and_return({})
      post path('pause'), headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:no_content)
      post path('resume'), headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:no_content)
      expect(Happsea::ConversationAiService).to have_received(:new)
        .with(conversation: conversation, actor: agent).twice
    end

    it 'says when the AI is switched off for every conversation' do
      allow(service).to receive(:resume).and_raise(Happsea::ConversationAiService::AiOff)
      post path('resume'), headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:conflict)
      expect(response.parsed_body).to eq({ 'code' => 'AI_OFF' })
    end

    it 'returns bad gateway when the bridge is unavailable' do
      %i[status pause resume].each { |m| allow(service).to receive(m).and_raise(Happsea::ConversationAiService::Unavailable) }
      get path, headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:bad_gateway)
      post path('pause'), headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:bad_gateway)
      post path('resume'), headers: agent.create_new_auth_token, as: :json
      expect(response).to have_http_status(:bad_gateway)
    end
  end
end
