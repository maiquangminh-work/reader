import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './app/AppShell.tsx';
import { AuthGate } from './shared/auth/AuthGate.tsx';
import { HomePage } from './features/home/HomePage.tsx';
import { TasksPage } from './features/tasks/TasksPage.tsx';
import { CalendarPage } from './features/calendar/CalendarPage.tsx';
import { HabitsPage } from './features/habits/HabitsPage.tsx';
import { ReaderPage } from './features/reader/ReaderPage.tsx';
import { SettingsPage } from './features/settings/SettingsPage.tsx';
import { ModulePlaceholderPage } from './features/placeholders/ModulePlaceholderPage.tsx';

export function App() {
  return (
    <BrowserRouter>
      <AuthGate>
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/habits" element={<HabitsPage />} />
            <Route path="/reader" element={<ReaderPage />} />
            <Route
              path="/finance"
              element={<ModulePlaceholderPage moduleId="finance" />}
            />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </AuthGate>
    </BrowserRouter>
  );
}
