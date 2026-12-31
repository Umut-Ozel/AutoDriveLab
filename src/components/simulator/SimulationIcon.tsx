import { Disc3, Flag, Gauge, Wind } from 'lucide-react';
import type { SimulationIconKey } from '@/lib/simulations';

interface SimulationIconProps {
  icon: SimulationIconKey;
  className?: string;
}

export function SimulationIcon({ icon, className }: SimulationIconProps) {
  switch (icon) {
    case 'gauge':
      return <Gauge className={className} />;
    case 'flag':
      return <Flag className={className} />;
    case 'disc':
      return <Disc3 className={className} />;
    case 'wind':
      return <Wind className={className} />;
  }
}
