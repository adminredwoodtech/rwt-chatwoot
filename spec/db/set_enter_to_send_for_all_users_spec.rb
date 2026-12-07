require 'rails_helper'
require Rails.root.join('db/migrate/20261207000000_set_enter_to_send_for_all_users.rb')

RSpec.describe SetEnterToSendForAllUsers do
  let(:expected) { { 'editor_message_key' => 'enter', 'enter_to_send_enabled' => true } }

  def migrate
    ActiveRecord::Migration.suppress_messages { described_class.new.up }
  end

  it 'switches existing users to enter, keeps other settings and can run twice' do
    opted_out = create(:user)
    # rubocop:disable Rails/SkipsModelValidations
    opted_out.update_columns(ui_settings: { 'editor_message_key' => 'cmd_enter', 'enter_to_send_enabled' => false, 'locale' => 'es' })
    without_settings = create(:user)
    without_settings.update_columns(ui_settings: nil)
    # rubocop:enable Rails/SkipsModelValidations

    2.times { migrate }

    expect(opted_out.reload.ui_settings).to eq(expected.merge('locale' => 'es'))
    expect(without_settings.reload.ui_settings).to eq(expected)
  end
end
