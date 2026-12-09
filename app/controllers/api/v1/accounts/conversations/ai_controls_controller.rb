class Api::V1::Accounts::Conversations::AiControlsController < Api::V1::Accounts::Conversations::BaseController
  before_action :require_human_actor

  def show
    render json: service.status.slice('ai_active')
  rescue Happsea::ConversationAiService::Unavailable
    head :bad_gateway
  end

  def pause
    service.pause
    head :no_content
  rescue Happsea::ConversationAiService::Unavailable
    head :bad_gateway
  end

  def resume
    service.resume
    head :no_content
  rescue Happsea::ConversationAiService::AiOff
    render json: { code: 'AI_OFF' }, status: :conflict
  rescue Happsea::ConversationAiService::Unavailable
    head :bad_gateway
  end

  private

  def require_human_actor
    head :forbidden unless Current.user.is_a?(User)
  end

  def service
    @service ||= Happsea::ConversationAiService.new(conversation: @conversation, actor: Current.user)
  end
end
