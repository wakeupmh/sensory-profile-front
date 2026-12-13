import React from 'react';
import { PlusIcon } from '@radix-ui/react-icons';

interface AddFabProps {
  label: string;
  onClick: () => void;
}

/**
 * The one floating "+" of the hub. It sits above the bottom nav (and the
 * home indicator) on phones, in the corner on desktop, and leaves a spacer
 * so the last card is never hidden under it.
 */
const AddFab: React.FC<AddFabProps> = ({ label, onClick }) => (
  <>
    <div aria-hidden="true" className="vela-fab-spacer" />
    <button type="button" className="vela-fab" onClick={onClick} aria-label={label} title={label}>
      <PlusIcon aria-hidden="true" width={26} height={26} />
    </button>
  </>
);

export default AddFab;
