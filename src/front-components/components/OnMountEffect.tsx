import { useEffect } from 'react';

type OnMountEffectProps = {
  onMount: () => void;
};

export const OnMountEffect = ({ onMount }: OnMountEffectProps) => {
  useEffect(() => {
    onMount();
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
};
