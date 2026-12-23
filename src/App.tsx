import { MotionConfig, motion } from 'motion/react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './app/AppShell.tsx';
import { AuthGate } from './shared/auth/AuthGate.tsx';
import { HomePage } from './features/home/HomePage.tsx';
import { TasksPage } from './features/tasks/TasksPage.tsx';
import { CalendarPage } from './features/calendar/CalendarPage.tsx';
import { HabitsPage } from './features/habits/HabitsPage.tsx';
import { ReaderPage } from './features/reader/ReaderPage.tsx';
import { AiLabPage } from './features/ailab/AiLabPage.tsx';
import { SettingsPage } from './features/settings/SettingsPage.tsx';
import { ModulePlaceholderPage } from './features/placeholders/ModulePlaceholderPage.tsx';

function AnimatedRoutes() {
  const location = useLocation();
  const isReader = location.pathname === '/reader';

  return (
    <motion.div
      key={location.pathname}
      className="hub-route-stage"
      initial={isReader ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={isReader ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
    >
      <Routes location={location}>
        <Route path="/" element={<HomePage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/habits" element={<HabitsPage />} />
        <Route path="/reader" element={<ReaderPage />} />
        <Route path="/ai-lab" element={<AiLabPage />} />
        <Route
          path="/finance"
          element={<ModulePlaceholderPage moduleId="finance" />}
        />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </motion.div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthGate>
          <AppShell>
            <AnimatedRoutes />
          </AppShell>
        </AuthGate>
      </BrowserRouter>
    </MotionConfig>
  );
}
