import type { Theme } from '@logto/schemas';

import logoUrl from '@/shared/assets/logo.png';

import styles from './index.module.scss';

type Props = {
  readonly className?: string;
  readonly theme?: Theme;
};

const LogtoSignature = ({ className }: Props) => {
  return (
    <div className={className}>
      <img alt="KumpeCloud Auth" className={styles.logo} draggable={false} src={logoUrl} />
    </div>
  );
};

export default LogtoSignature;
