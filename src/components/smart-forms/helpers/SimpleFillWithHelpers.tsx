import type { ComponentProps } from 'react';
import SimpleFillFlow from '../SimpleFillFlow';
import type { SmartFormSubmission } from '../../../types/smartForms';
import { useFillHelpers } from './useFillHelpers';

type Props = Omit<ComponentProps<typeof SimpleFillFlow>, 'helpers' | 'formTitle'> & {
  submission: SmartFormSubmission;
};

/** The simple flow with Vela's helpers, loaded once the form is known (hooks can't wait on a condition). */
export default function SimpleFillWithHelpers({ submission, ...props }: Props) {
  const helpers = useFillHelpers(submission, props.schema);
  return <SimpleFillFlow {...props} helpers={helpers} formTitle={submission.title} />;
}
