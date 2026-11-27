import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

export const CoinIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="4" y="1" width="8" height="14" fill="#000000" />
    <rect x="3" y="2" width="10" height="12" fill="#000000" />
    <rect x="5" y="2" width="6" height="12" fill="#FCD800" />
    <rect x="4" y="3" width="8" height="10" fill="#FCD800" />
    <rect x="5" y="3" width="2" height="10" fill="#FFF8A8" />
    <rect x="9" y="3" width="2" height="10" fill="#C87400" />
    <rect x="7" y="4" width="2" height="8" fill="#E09400" />
  </svg>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="4" y="1" width="8" height="14" fill="#000000" />
    <rect x="2" y="3" width="12" height="10" fill="#000000" />
    <rect x="1" y="4" width="14" height="8" fill="#000000" />
    <rect x="4" y="2" width="8" height="12" fill="#FFFFFF" />
    <rect x="2" y="4" width="12" height="8" fill="#FFFFFF" />
    <rect x="7" y="4" width="2" height="5" fill="#D82800" />
    <rect x="7" y="7" width="4" height="2" fill="#000000" />
  </svg>
);

export const SkullIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="3" y="1" width="10" height="10" fill="#000000" />
    <rect x="2" y="3" width="12" height="7" fill="#000000" />
    <rect x="4" y="10" width="8" height="5" fill="#000000" />
    <rect x="4" y="2" width="8" height="8" fill="#FFFFFF" />
    <rect x="3" y="4" width="10" height="5" fill="#FFFFFF" />
    <rect x="5" y="10" width="6" height="4" fill="#FFFFFF" />
    <rect x="4" y="5" width="3" height="3" fill="#000000" />
    <rect x="9" y="5" width="3" height="3" fill="#000000" />
    <rect x="7" y="8" width="2" height="2" fill="#000000" />
    <rect x="6" y="12" width="1" height="2" fill="#000000" />
    <rect x="9" y="12" width="1" height="2" fill="#000000" />
  </svg>
);

export const RestartIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="4" y="2" width="8" height="2" fill="currentColor" />
    <rect x="2" y="4" width="2" height="8" fill="currentColor" />
    <rect x="4" y="12" width="8" height="2" fill="currentColor" />
    <rect x="12" y="4" width="2" height="4" fill="currentColor" />
    <rect x="10" y="6" width="6" height="2" fill="currentColor" />
    <rect x="12" y="8" width="2" height="2" fill="currentColor" />
  </svg>
);

export const SpeakerOnIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="1" y="5" width="4" height="6" fill="currentColor" />
    <rect x="5" y="3" width="2" height="10" fill="currentColor" />
    <rect x="7" y="2" width="2" height="12" fill="currentColor" />
    <rect x="11" y="5" width="2" height="6" fill="#FCD800" />
    <rect x="14" y="3" width="2" height="10" fill="#FCD800" />
  </svg>
);

export const SpeakerOffIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="1" y="5" width="4" height="6" fill="currentColor" />
    <rect x="5" y="3" width="2" height="10" fill="currentColor" />
    <rect x="7" y="2" width="2" height="12" fill="currentColor" />
    <rect x="10" y="4" width="2" height="2" fill="#FF3828" />
    <rect x="14" y="4" width="2" height="2" fill="#FF3828" />
    <rect x="12" y="6" width="2" height="4" fill="#FF3828" />
    <rect x="10" y="10" width="2" height="2" fill="#FF3828" />
    <rect x="14" y="10" width="2" height="2" fill="#FF3828" />
  </svg>
);

export const BackIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="6" y="3" width="2" height="10" fill="currentColor" />
    <rect x="4" y="5" width="2" height="6" fill="currentColor" />
    <rect x="2" y="7" width="2" height="2" fill="currentColor" />
    <rect x="8" y="7" width="6" height="2" fill="currentColor" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="6" y="1" width="4" height="2" fill="currentColor" />
    <rect x="6" y="13" width="4" height="2" fill="currentColor" />
    <rect x="1" y="6" width="2" height="4" fill="currentColor" />
    <rect x="13" y="6" width="2" height="4" fill="currentColor" />
    <rect x="3" y="3" width="10" height="10" fill="currentColor" />
    <rect x="6" y="6" width="4" height="4" fill="#181828" />
  </svg>
);

export const WindowIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="1" y="2" width="14" height="12" fill="currentColor" />
    <rect x="3" y="6" width="10" height="6" fill="#5C94FC" />
    <rect x="3" y="3" width="2" height="2" fill="#FCD800" />
    <rect x="6" y="3" width="2" height="2" fill="#FFFFFF" />
  </svg>
);

export const FlagIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="3" y="1" width="2" height="14" fill="#FFFFFF" />
    <rect x="2" y="13" width="4" height="2" fill="#FCD800" />
    <rect x="5" y="2" width="9" height="7" fill="#D82800" />
    <rect x="7" y="4" width="3" height="3" fill="#FCD800" />
  </svg>
);

export const WarningIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="7" y="1" width="2" height="2" fill="#000000" />
    <rect x="5" y="3" width="6" height="3" fill="#000000" />
    <rect x="3" y="6" width="10" height="4" fill="#000000" />
    <rect x="1" y="10" width="14" height="5" fill="#000000" />
    <rect x="7" y="3" width="2" height="2" fill="#FCD800" />
    <rect x="5" y="5" width="6" height="4" fill="#FCD800" />
    <rect x="3" y="9" width="10" height="4" fill="#FCD800" />
    <rect x="7" y="6" width="2" height="4" fill="#000000" />
    <rect x="7" y="11" width="2" height="2" fill="#000000" />
  </svg>
);

export const StarIcon: React.FC<IconProps & { filled?: boolean }> = ({
  size = 18,
  filled = true,
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="7" y="1" width="2" height="3" fill="#000000" />
    <rect x="5" y="4" width="6" height="2" fill="#000000" />
    <rect x="1" y="6" width="14" height="3" fill="#000000" />
    <rect x="3" y="9" width="10" height="2" fill="#000000" />
    <rect x="2" y="11" width="5" height="4" fill="#000000" />
    <rect x="9" y="11" width="5" height="4" fill="#000000" />
    <rect
      x="7"
      y="2"
      width="2"
      height="3"
      fill={filled ? '#FCD800' : '#404458'}
    />
    <rect
      x="3"
      y="7"
      width="10"
      height="2"
      fill={filled ? '#FCD800' : '#404458'}
    />
    <rect
      x="5"
      y="5"
      width="6"
      height="5"
      fill={filled ? '#FCD800' : '#404458'}
    />
    <rect
      x="3"
      y="10"
      width="4"
      height="3"
      fill={filled ? '#FCD800' : '#404458'}
    />
    <rect
      x="9"
      y="10"
      width="4"
      height="3"
      fill={filled ? '#FCD800' : '#404458'}
    />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="3" y="2" width="2" height="12" fill="currentColor" />
    <rect x="5" y="3" width="2" height="10" fill="currentColor" />
    <rect x="7" y="4" width="2" height="8" fill="currentColor" />
    <rect x="9" y="5" width="2" height="6" fill="currentColor" />
    <rect x="11" y="6" width="2" height="4" fill="currentColor" />
    <rect x="13" y="7" width="1" height="2" fill="currentColor" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="8" width="2" height="2" fill="currentColor" />
    <rect x="4" y="10" width="2" height="2" fill="currentColor" />
    <rect x="6" y="10" width="2" height="2" fill="currentColor" />
    <rect x="8" y="8" width="2" height="2" fill="currentColor" />
    <rect x="10" y="6" width="2" height="2" fill="currentColor" />
    <rect x="12" y="4" width="2" height="2" fill="currentColor" />
  </svg>
);

export const GripIcon: React.FC<IconProps> = ({ size = 12, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="1" y="2" width="10" height="2" fill="currentColor" />
    <rect x="1" y="5" width="10" height="2" fill="currentColor" />
    <rect x="1" y="8" width="10" height="2" fill="currentColor" />
  </svg>
);

export const LockIcon: React.FC<IconProps> = ({ size = 12, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    <rect x="5" y="2" width="6" height="2" fill="currentColor" />
    <rect x="4" y="4" width="2" height="3" fill="currentColor" />
    <rect x="10" y="4" width="2" height="3" fill="currentColor" />
    <rect x="3" y="7" width="10" height="7" fill="#FCD800" />
    <rect x="2" y="7" width="1" height="7" fill="#000000" />
    <rect x="13" y="7" width="1" height="7" fill="#000000" />
    <rect x="3" y="14" width="10" height="1" fill="#000000" />
    <rect x="7" y="9" width="2" height="3" fill="#000000" />
  </svg>
);
