/**
 * The contract every card in the Home "moment" stack follows (see HomeMoments).
 * `active`: this card is the one shown on this visit; a card that is not active
 * renders nothing and spends nothing (no marks, no consumed nudges).
 * `onAvailability`: reported once the card has settled, true when it has
 * something to show.
 */
export interface MomentSlotProps {
  active?: boolean;
  onAvailability?: (available: boolean) => void;
}
