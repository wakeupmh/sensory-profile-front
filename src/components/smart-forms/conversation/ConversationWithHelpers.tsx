import type { ComponentProps } from 'react';
import type { SmartFormSubmission } from '../../../types/smartForms';
import { useFillHelpers } from '../helpers/useFillHelpers';
import ConversationFlow from './ConversationFlow';

type Props = Omit<ComponentProps<typeof ConversationFlow>, 'helpers' | 'formTitle' | 'submissionId'> & {
  submission: SmartFormSubmission;
};

/** The conversation with the fill helpers (notes, last time, pause, ask someone) loaded for this submission. */
export default function ConversationWithHelpers({ submission, ...props }: Props) {
  const helpers = useFillHelpers(submission, props.schema);
  return <ConversationFlow {...props} submissionId={submission.id} helpers={helpers} formTitle={submission.title} />;
}
