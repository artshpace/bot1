/** Maps Supabase Auth error codes to user-facing Russian messages. */
const MESSAGES: Record<string, string> = {
  invalid_credentials: "Неверный email или пароль.",
  email_not_confirmed: "Подтвердите email: мы отправили письмо со ссылкой.",
  user_already_exists: "Аккаунт с этим email уже существует. Войдите.",
  email_exists: "Аккаунт с этим email уже существует. Войдите.",
  weak_password: "Пароль слишком простой. Используйте буквы и цифры.",
  same_password: "Новый пароль должен отличаться от текущего.",
  over_email_send_rate_limit: "Слишком много писем. Попробуйте через несколько минут.",
  over_request_rate_limit: "Слишком много попыток. Попробуйте через несколько минут.",
  signup_disabled: "Регистрация временно недоступна.",
  user_banned: "Аккаунт заблокирован. Обратитесь в поддержку.",
  otp_expired: "Ссылка устарела. Запросите новую.",
  provider_disabled: "Этот способ входа не включён.",
};

export const GENERIC_AUTH_ERROR = "Не удалось выполнить запрос. Попробуйте ещё раз.";

export function authErrorMessage(error: { code?: string; status?: number } | null | undefined): string {
  if (!error) return GENERIC_AUTH_ERROR;
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.status === 429) return MESSAGES.over_request_rate_limit;
  return GENERIC_AUTH_ERROR;
}

/** Messages for ?error= on the login page (from callbacks). */
export const CALLBACK_ERRORS: Record<string, string> = {
  callback: "Не удалось завершить вход. Попробуйте ещё раз.",
  link: "Ссылка недействительна или устарела. Запросите новую.",
  blocked: "Аккаунт заблокирован.",
};
