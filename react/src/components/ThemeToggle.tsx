// Light/dark toggle in the shell header. The button's accessible name says what it does.
import { Moon, Sun } from 'lucide-react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useTheme } from '../state/theme';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const next = theme === 'light' ? 'dark' : 'light';
  return (
    <ButtonComponent
      cssClass="e-flat app-shell-icon-button"
      onClick={() => setTheme(next)}
      type="button"
      aria-label={`Switch to ${next} theme`}
    >
      {/* pointer-events:none keeps the icon from swallowing the click on the button */}
      <span style={{ pointerEvents: 'none', display: 'inline-flex' }}>
        {theme === 'light' ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
      </span>
    </ButtonComponent>
  );
}
