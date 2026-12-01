// The Syncfusion chart theme for the frame (axis labels, gridlines, tooltip, legend text).
import type { AppTheme } from './theme';

export function chartThemeFrom(theme: AppTheme): 'Tailwind3' | 'Tailwind3Dark' {
  return theme === 'dark' ? 'Tailwind3Dark' : 'Tailwind3';
}
