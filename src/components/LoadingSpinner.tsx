import VelaLoader from './brand/VelaLoader';

interface LoadingSpinnerProps {
  size?: 'small' | 'medium' | 'large';
  /** Kept for compatibility; the sail always wears the brand colours. */
  color?: string;
  text?: string;
}

const SIZES = { small: 26, medium: 38, large: 52 } as const;

/** Every wait in the app is the Vela sail rocking on a wave. */
const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ size = 'medium', text }) => <VelaLoader size={SIZES[size]} text={text} />;

export default LoadingSpinner;
