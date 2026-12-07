class SetEnterToSendForAllUsers < ActiveRecord::Migration[7.1]
  # Staff cannot reach profile settings, so existing agents are switched here.
  # Merges into ui_settings, keeping every other key. Safe to run twice.
  def up
    execute <<~SQL.squish
      UPDATE users
      SET ui_settings = COALESCE(ui_settings, '{}'::jsonb)
          || '{"editor_message_key":"enter","enter_to_send_enabled":true}'::jsonb
    SQL
  end

  def down; end
end
