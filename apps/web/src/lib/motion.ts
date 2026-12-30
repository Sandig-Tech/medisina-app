// Shared Motion presets. Timings mirror the motion tokens in index.css.
const surfaceEnter = { duration: 0.2, ease: [0.2, 0, 0, 1] as const };
const surfaceExit = { duration: 0.15, ease: [0.3, 0, 1, 1] as const };

const preset = (hidden: { opacity?: number; y?: number }) => ({
  initial: hidden,
  animate: { opacity: 1, y: 0, transition: surfaceEnter },
  exit: { ...hidden, transition: surfaceExit },
});

export const enterMotion = preset({ opacity: 0, y: 8 });
export const overlayMotion = preset({ opacity: 0 });
export const sheetMotion = preset({ y: 24 });
export const toastMotion = preset({ opacity: 0, y: 12 });
