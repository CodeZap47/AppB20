import { useEffect, useState, type ComponentType } from 'react';
import { createHashRouter, RouterProvider, type RouteObject } from 'react-router';
import { displayNameError } from '@b20/core';
import { ErrorPage } from './components/ErrorPage';
import { Layout } from './components/Layout';
import { RouteProgress } from './components/RouteProgress';
import { SpacetimeProvider } from './lib/spacetime';
import { AuthProvider, useSession, useSessionStore } from './auth/AuthContext';
import { SignInPage } from './auth/SignInPage';
import { JoinPage } from './auth/JoinPage';
import { AuthFrame } from './auth/AuthFrame';
import { useDataSource, useSnapshot } from './data/DataContext';
import { SpacetimeDataSource } from './data/spacetime';
import { config } from './config';
import { PlatformContext, usePlatform } from './components/PlatformContext';
import { browserAppPresenceEnvironment } from './data/appPresenceStore';
import { DataProvider } from './data/DataContext';
import type { DemoDataSource } from './data/demo';
import type { Platform } from './platform';
import { ThemeProvider } from './design/Theme';
import { useSupabaseAuth } from './auth/SupabaseAuthProvider';
import { CreatePasswordPage, PasskeySuggestionPage } from './auth/SupabaseSignInForm';
import { capturePendingInvitation, clearPendingInvitation, preparePendingInvitation } from './auth/pendingInvitation';
import { captureInviteLink } from './auth/inviteLink';

captureInviteLink();
capturePendingInvitation();

function InvitationAlreadyJoined() {
  useEffect(() => { clearPendingInvitation(); }, []);
  return <section className="panel"><h1>Ya eres integrante del grupo</h1><p>Este enlace no cambia tu acceso actual.</p><a href="#/modulos">Entrar al grupo</a></section>;
}

/**
 * Cada archivo de `pages/` es un chunk aparte: el router lo descarga al entrar en una de sus
 * rutas, mantiene visible la pantalla anterior mientras llega y Layout muestra la carga.
 * El router empieza a descargar la ruta inicial al crearse, en paralelo con la sesión.
 */
const pages = {
  academicHub: () => import('./pages/AcademicHubPages'),
  activities: () => import('./pages/ActivitiesPage'),
  agent: () => import('./pages/AgentPage'),
  birthdays: () => import('./pages/BirthdaysPage'),
  chatTools: () => import('./pages/ChatToolsPage'),
  examDetail: () => import('./pages/ExamDetailPage'),
  exams: () => import('./pages/ExamsPage'),
  guides: () => import('./pages/GuidesPage'),
  help: () => import('./pages/HelpPage'),
  home: () => import('./pages/HomePage'),
  install: () => import('./pages/InstallPage'),
  leaderboard: () => import('./pages/LeaderboardPage'),
  messages: () => import('./pages/MessagesPage'),
  module: () => import('./pages/ModulePage'),
  museum: () => import('./pages/MuseumPage'),
  notes: () => import('./pages/NotesPage'),
  notifications: () => import('./pages/NotificationsPage'),
  opportunities: () => import('./pages/OpportunitiesPage'),
  polls: () => import('./pages/PollsPage'),
  practice: () => import('./pages/PracticePage'),
  presentations: () => import('./pages/PresentationsPage'),
  profiles: () => import('./pages/ProfilesPage'),
  questions: () => import('./pages/QuestionsPage'),
  retiredContent: () => import('./pages/RetiredContentPage'),
  rooms: () => import('./pages/RoomsPage'),
  settings: () => import('./pages/SettingsPage'),
  signals: () => import('./pages/SignalsPage'),
  spaced: () => import('./pages/SpacedPage'),
  teaching: () => import('./pages/TeachingPage'),
  visualProjects: () => import('./pages/VisualProjectsPage'),
  visualScene: () => import('./pages/VisualScenePage'),
  whatsNew: () => import('./pages/WhatsNewPage'),
  works: () => import('./pages/WorksPage'),
};

function screen<M>(load: () => Promise<M>, pick: (module: M) => ComponentType) {
  return async () => ({ Component: pick(await load()) });
}

/**
 * Se usa hash routing porque funciona igual en la web, en las páginas empaquetadas de la
 * extensión (chrome-extension://) y dentro del WebView de Capacitor.
 * Las rutas específicas de cada módulo van antes de la ruta genérica `m/:moduleId`.
 */
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    // Si el propio armazón falla no queda menú: el aviso ocupa toda la pantalla.
    errorElement: <ErrorPage />,
    children: [
      {
        // Un fallo en una pantalla se muestra dentro del armazón, con el menú a la mano.
        errorElement: <ErrorPage />,
        // Primera carga: el menú se ve mientras llega la pantalla inicial.
        hydrateFallbackElement: <RouteProgress />,
        children: [
          { index: true, lazy: screen(pages.whatsNew, (m) => m.WhatsNewPage) },
          { path: 'invitacion', element: <InvitationAlreadyJoined /> },
          { path: 'm/inicio', lazy: screen(pages.whatsNew, (m) => m.WhatsNewPage) },
          { path: 'modulos', lazy: screen(pages.home, (m) => m.HomePage) },
          { path: 'm/calendario', lazy: screen(pages.academicHub, (m) => m.AssignmentCalendarPage) },
          { path: 'm/laboratorio-visual', lazy: screen(pages.visualProjects, (m) => m.VisualProjectsPage) },
          { path: 'm/laboratorio-visual/nuevo', lazy: screen(pages.visualProjects, (m) => m.VisualProjectFormPage) },
          { path: 'm/laboratorio-visual/:projectId/editar', lazy: screen(pages.visualProjects, (m) => m.VisualProjectFormPage) },
          { path: 'm/laboratorio-visual/:projectId/escena', lazy: screen(pages.visualScene, (m) => m.VisualScenePage) },
          {
            path: 'm/laboratorio-visual/:projectId/escena/editar',
            lazy: async () => {
              const { VisualScenePage } = await pages.visualScene();
              return { element: <VisualScenePage editing /> };
            },
          },
          { path: 'm/laboratorio-visual/:projectId', lazy: screen(pages.visualProjects, (m) => m.VisualProjectPage) },
          { path: 'm/materias', lazy: screen(pages.academicHub, (m) => m.SubjectsPage) },
          { path: 'm/materias/:subjectId', lazy: screen(pages.academicHub, (m) => m.SubjectsPage) },
          {
            path: 'm/mensajes',
            lazy: screen(pages.messages, (m) => m.MessagesLayout),
            // `fill`: la pantalla ocupa todo el alto y se desplaza por dentro (ver Layout).
            handle: { fill: true },
            children: [
              { index: true, lazy: screen(pages.messages, (m) => m.GroupThread) },
              { path: 'directos', lazy: screen(pages.messages, (m) => m.ThreadPlaceholder) },
              { path: 'directos/:conversationId', lazy: screen(pages.messages, (m) => m.DirectThread) },
              { path: 'canales/:channelId', lazy: screen(pages.messages, (m) => m.ChannelThread) },
              { path: 'stickers', lazy: screen(pages.chatTools, (m) => m.StickersPage) },
              { path: 'comandos', lazy: screen(pages.chatTools, (m) => m.CommandsPage) },
            ],
          },
          { path: 'm/tareas', lazy: screen(pages.works, (m) => m.AssignmentsPage) },
          { path: 'm/tareas/nueva', lazy: screen(pages.works, (m) => m.AssignmentFormPage) },
          { path: 'm/tareas/:assignmentId', lazy: screen(pages.works, (m) => m.AssignmentPage) },
          { path: 'm/tareas/:assignmentId/editar', lazy: screen(pages.works, (m) => m.AssignmentFormPage) },
          { path: 'm/tareas/:assignmentId/subir', lazy: screen(pages.works, (m) => m.SubmitWorkPage) },
          { path: 'm/perfiles', lazy: screen(pages.profiles, (m) => m.ProfilesPage) },
          { path: 'm/retirados', lazy: screen(pages.retiredContent, (m) => m.RetiredContentPage) },
          { path: 'm/avisos', lazy: screen(pages.notifications, (m) => m.NotificationsPage) },
          { path: 'perfil/:memberId', lazy: screen(pages.profiles, (m) => m.ProfilePage) },
          { path: 'm/cumpleanos', lazy: screen(pages.birthdays, (m) => m.BirthdaysPage) },
          { path: 'm/actividades', lazy: screen(pages.activities, (m) => m.ActivitiesPage) },
          { path: 'm/actividades/nueva', lazy: screen(pages.activities, (m) => m.ActivityFormPage) },
          { path: 'm/actividades/:activityId', lazy: screen(pages.activities, (m) => m.ActivityPage) },
          { path: 'm/actividades/:activityId/editar', lazy: screen(pages.activities, (m) => m.ActivityFormPage) },
          { path: 'm/notas', lazy: screen(pages.notes, (m) => m.NotesPage) },
          { path: 'm/notas/nueva', lazy: screen(pages.notes, (m) => m.NoteFormPage) },
          { path: 'm/notas/:noteId', lazy: screen(pages.notes, (m) => m.NotePage) },
          { path: 'm/notas/:noteId/editar', lazy: screen(pages.notes, (m) => m.NoteFormPage) },
          { path: 'm/preguntas', lazy: screen(pages.questions, (m) => m.QuestionsPage) },
          { path: 'm/preguntas/nueva', lazy: screen(pages.questions, (m) => m.AskQuestionPage) },
          { path: 'm/preguntas/:questionId', lazy: screen(pages.questions, (m) => m.QuestionPage) },
          { path: 'm/guias', lazy: screen(pages.guides, (m) => m.GuidesPage) },
          { path: 'm/guias/nueva', lazy: screen(pages.guides, (m) => m.GuideFormPage) },
          { path: 'm/guias/compendio', lazy: screen(pages.guides, (m) => m.GuideCompendiumPage) },
          { path: 'm/guias/:guideId', lazy: screen(pages.guides, (m) => m.GuidePage) },
          { path: 'm/guias/:guideId/editar', lazy: screen(pages.guides, (m) => m.GuideFormPage) },
          { path: 'm/aprende-ensenando', lazy: screen(pages.teaching, (m) => m.TeachingPage) },
          { path: 'm/aprende-ensenando/nueva', lazy: screen(pages.teaching, (m) => m.TeachingFormPage) },
          { path: 'm/aprende-ensenando/:practiceId', lazy: screen(pages.teaching, (m) => m.TeachingPracticePage) },
          { path: 'm/salas', lazy: screen(pages.rooms, (m) => m.RoomsPage) },
          { path: 'm/salas/nueva', lazy: screen(pages.rooms, (m) => m.RoomFormPage) },
          { path: 'm/salas/:roomId', lazy: screen(pages.rooms, (m) => m.RoomPage) },
          { path: 'm/salas/:roomId/editar', lazy: screen(pages.rooms, (m) => m.RoomFormPage) },
          { path: 'm/agente', lazy: screen(pages.agent, (m) => m.AgentPage) },
          { path: 'm/senales', lazy: screen(pages.signals, (m) => m.SignalsPage) },
          { path: 'm/repaso', lazy: screen(pages.spaced, (m) => m.SpacedPage) },
          { path: 'm/repaso/nueva', lazy: screen(pages.spaced, (m) => m.SpacedCollectionFormPage) },
          { path: 'm/repaso/colecciones/:collectionId', lazy: screen(pages.spaced, (m) => m.SpacedCollectionPage) },
          { path: 'm/repaso/colecciones/:collectionId/editar', lazy: screen(pages.spaced, (m) => m.SpacedCollectionFormPage) },
          { path: 'm/repaso/tarjetas/nueva', lazy: screen(pages.spaced, (m) => m.SpacedCardFormPage) },
          { path: 'm/repaso/tarjetas/:cardId/editar', lazy: screen(pages.spaced, (m) => m.SpacedCardFormPage) },
          { path: 'm/repaso/sesion', lazy: screen(pages.spaced, (m) => m.SpacedSessionPage) },
          { path: 'm/exposiciones', lazy: screen(pages.presentations, (m) => m.PresentationsPage) },
          { path: 'm/exposiciones/nueva', lazy: screen(pages.presentations, (m) => m.PresentationFormPage) },
          { path: 'm/exposiciones/:practiceId', lazy: screen(pages.presentations, (m) => m.PresentationPracticePage) },
          { path: 'm/exposiciones/:practiceId/editar', lazy: screen(pages.presentations, (m) => m.PresentationFormPage) },
          { path: 'm/exposiciones/:practiceId/intentos/:attemptId', lazy: screen(pages.presentations, (m) => m.PresentationAttemptPage) },
          { path: 'm/examenes', lazy: screen(pages.exams, (m) => m.ExamsPage) },
          { path: 'm/examenes/nuevo', lazy: screen(pages.exams, (m) => m.ExamCreatePage) },
          { path: 'm/examenes/intentos/:attemptId', lazy: screen(pages.examDetail, (m) => m.ExamAttemptPage) },
          { path: 'm/examenes/:examId/regenerar', lazy: screen(pages.exams, (m) => m.ExamCreatePage) },
          { path: 'm/examenes/:examId', lazy: screen(pages.examDetail, (m) => m.ExamPage) },
          { path: 'm/leaderboard', lazy: screen(pages.leaderboard, (m) => m.LeaderboardPage) },
          { path: 'm/leaderboard/:memberId', lazy: screen(pages.leaderboard, (m) => m.ContributorPage) },
          { path: 'm/votaciones', lazy: screen(pages.polls, (m) => m.PollsPage) },
          { path: 'm/votaciones/nueva', lazy: screen(pages.polls, (m) => m.PollFormPage) },
          { path: 'm/votaciones/:pollId', lazy: screen(pages.polls, (m) => m.PollPage) },
          { path: 'm/votaciones/:pollId/editar', lazy: screen(pages.polls, (m) => m.PollFormPage) },
          { path: 'm/ayuda', lazy: screen(pages.help, (m) => m.HelpPage) },
          { path: 'm/retos', lazy: screen(pages.practice, (m) => m.ChallengesPage) },
          { path: 'm/retos/nuevo', lazy: screen(pages.practice, (m) => m.ChallengeCreatePage) },
          { path: 'm/retos/:challengeId', lazy: screen(pages.practice, (m) => m.ChallengeDetailPage) },
          { path: 'm/revision-codigo', lazy: screen(pages.practice, (m) => m.CodeReviewsPage) },
          { path: 'm/revision-codigo/nueva', lazy: screen(pages.practice, (m) => m.CodeReviewCreatePage) },
          { path: 'm/revision-codigo/:reviewId', lazy: screen(pages.practice, (m) => m.CodeReviewDetailPage) },
          { path: 'm/museo-bugs', lazy: screen(pages.museum, (m) => m.MuseumPage) },
          { path: 'm/oportunidades', lazy: screen(pages.opportunities, (m) => m.OpportunitiesPage) },
          { path: 'm/ayuda/nueva', lazy: screen(pages.help, (m) => m.HelpFormPage) },
          { path: 'm/ayuda/contactos', lazy: screen(pages.help, (m) => m.HelpContactsPage) },
          { path: 'm/ayuda/:postId', lazy: screen(pages.help, (m) => m.HelpPostPage) },
          { path: 'm/ayuda/:postId/editar', lazy: screen(pages.help, (m) => m.HelpFormPage) },
          { path: 'm/:moduleId', lazy: screen(pages.module, (m) => m.ModulePage) },
          { path: 'ajustes', lazy: screen(pages.settings, (m) => m.SettingsPage) },
          { path: 'instalar', lazy: screen(pages.install, (m) => m.InstallPage) },
        ],
      },
    ],
  },
];

const router = createHashRouter(routes);

/** La autenticación es obligatoria en ambos modos; la URL nunca permite omitirla. */
export function App({ platform }: { platform: Platform }) {
  const [invitationReady, setInvitationReady] = useState(false);
  useEffect(() => { let alive = true; void preparePendingInvitation().finally(() => { if (alive) setInvitationReady(true); }); return () => { alive = false; }; }, []);
  if (!invitationReady) return <AuthFrame title="Preparando el acceso" busy><p role="status">Preparando el acceso…</p></AuthFrame>;
  return (
    <ThemeProvider><PlatformContext value={platform}>
      <AuthProvider platform={platform}>
        <SignedInGate />
      </AuthProvider>
    </PlatformContext></ThemeProvider>
  );
}

/** Una sesión real puede usar fixtures privados en memoria o el grupo real según configuración. */
function SignedInGate() {
  const session = useSession();
  const supabase = useSupabaseAuth();
  if (supabase?.pending === 'password') return <CreatePasswordPage />;
  if (supabase?.pending === 'passkey') return <PasskeySuggestionPage />;
  if (session?.status !== 'signedIn') return <SignInPage />;
  if (config.dataMode === 'demo') {
    return <DemoApp subject={session.profile.subject} key={session.profile.subject} />;
  }
  return (
    <SpacetimeProvider token={session.token} key={session.token}>
      <MembershipGate />
    </SpacetimeProvider>
  );
}

/**
 * Con sesión: espera los datos y exige membresía activa y nombre válido antes de abrir la app.
 */
function MembershipGate() {
  const { connection, connectionError, me } = useSnapshot();
  const dataSource = useDataSource();
  const sessionStore = useSessionStore();
  if (connection === 'offline') {
    return (
      <AuthFrame title="No pudimos conectar con tu grupo"
        description="Comprueba tu conexión y vuelve a intentarlo.">
        <p className="auth-feedback auth-feedback--error" role="alert">{connectionError ?? 'No se pudo conectar con el grupo.'}</p>
        <button type="button" className="auth-action" onClick={() => {
          if (dataSource instanceof SpacetimeDataSource) dataSource.connect();
        }}>Volver a conectar</button>
        <button type="button" className="auth-action auth-action--secondary" onClick={() => sessionStore?.signOut()}>
          Cerrar sesión
        </button>
      </AuthFrame>
    );
  }
  if (connection === 'connecting') {
    return (
      <AuthFrame title="Conectando con tu grupo" busy>
        <p className="auth-loading" role="status"><span className="auth-spinner" aria-hidden="true" />Conectando con el grupo…</p>
      </AuthFrame>
    );
  }
  if (me?.status !== 'active' || displayNameError(me.displayName)) return <JoinPage />;
  return <RouterProvider router={router} />;
}

function DemoApp({ subject }: { subject: string }) {
  const platform = usePlatform();
  const [owned, setOwned] = useState<{ subject: string; data: DemoDataSource } | null>(null);
  useEffect(() => {
    // StrictMode ejecuta setup/cleanup/setup: cada setup debe poseer una fuente nueva.
    // Los fixtures se cargan aparte para que no formen parte del bundle de producción.
    let active = true;
    let data: DemoDataSource | undefined;
    void import('./data/demo').then(({ createDemoState, DemoDataSource }) => {
      if (!active) return;
      data = new DemoDataSource(createDemoState(), 'demo-1', undefined, browserAppPresenceEnvironment(platform === 'android'), { visualPersistenceKey: 'b20-visual-lab-demo-v1' });
      setOwned({ subject, data });
    });
    return () => { active = false; data?.dispose(); };
  }, [subject, platform]);
  if (!owned || owned.subject !== subject) {
    return <AuthFrame title="Todo listo para explorar" busy>
      <p className="auth-loading" role="status"><span className="auth-spinner" aria-hidden="true" />Preparando datos de prueba…</p>
    </AuthFrame>;
  }
  return (
    <DataProvider source={owned.data}>
      <RouterProvider router={router} />
    </DataProvider>
  );
}
