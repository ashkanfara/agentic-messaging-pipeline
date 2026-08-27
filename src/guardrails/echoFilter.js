// Echo-message filter.
//
// Social messaging webhooks (Instagram DM/comment webhooks in the real
// system; any social API in general) commonly re-deliver a copy of the
// message the BOT ITSELF just sent, tagged as if it were inbound. Without
// this filter, an agent can end up replying to its own reply — a real
// failure mode encountered while operating the production system, not a
// hypothetical one.
//
// The rule is deliberately dumb and cheap: if the sender ID matches the
// account's own business ID, it is never treated as a customer message.

export function isEcho(message, ownAccountId) {
  if (!message || !ownAccountId) return false;
  return message.senderId === ownAccountId;
}
