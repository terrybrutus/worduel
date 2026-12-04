class PublicRequestError extends Error {}

export function userErrorMessage(
  error: unknown,
  fallback = "Worduel could not complete that request. Please try again.",
): string {
  if (error instanceof PublicRequestError) return error.message;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const text = message.toLowerCase();
  if (/not in (?:the )?word list|not a word|notaword/.test(text))
    return "Not in the word list. Try another word.";
  if (/already guessed/.test(text)) return "You already tried that word.";
  if (/not your turn|notyourturn/.test(text)) return "Wait for your turn.";
  if (/session.*expired|expired.*session|invalid.*session/.test(text))
    return "Your session expired. Refresh Worduel or sign in again.";
  if (/account.*disabled|account unavailable/.test(text))
    return "This account is unavailable. Sign in again.";
  if (/challenge.*(?:expired|not found)/.test(text))
    return "This challenge is no longer available.";
  if (/round is finished|round has ended/.test(text))
    return "This round has finished.";
  if (/game_full|game is full|game full/.test(text))
    return "This game is full.";
  if (/game_not_found|game not found/.test(text)) return "Game not found.";
  if (/already_in_game|already in this game/.test(text))
    return "You are already in this game.";
  if (/username/.test(text) && /letters|numbers|24/.test(text))
    return "Use up to 24 letters, numbers, underscores or hyphens for your username.";
  if (/word bank.*(?:limit|large)|combined word bank|1000.word/.test(text))
    return "Your Word Bank is too large to combine. Your progress has not been discarded.";
  if (/word bank changed on another device/.test(text))
    return "Your Word Bank changed on another device. Please retry.";
  if (/only your current guest progress/.test(text))
    return "This guest progress cannot be linked to that account.";
  if (/finish the match between/.test(text))
    return "Finish the current match before combining these accounts.";
  if (
    /timed out|failed to fetch|network|offline|lost connection|lost response/.test(
      text,
    )
  )
    return "Connection interrupted. Please try again.";
  return fallback;
}

export function requestError(error: unknown, fallback?: string): Error {
  return new PublicRequestError(userErrorMessage(error, fallback), {
    cause: error,
  });
}
