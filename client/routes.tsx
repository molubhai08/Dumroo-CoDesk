import { Link, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useSession, useAction } from './hooks/useSession'
import { signOut } from './api/auth'
import {DemoPage} from './pages/DemoPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { SignupPage } from './pages/SignupPage'
import {InvitationsPage} from './pages/InvitationsPage'
import { InvitationPage } from './pages/InvitationPage'
import { OnboardingPage } from './pages/OnboardingPage'
import { lazy, Suspense } from 'react'
import { OrganizationSettingsPage } from './pages/OrganizationSettingsPage'
import { NotFoundPage } from './pages/NotFoundPage'
const WorkspacePage = lazy(() => import('./pages/WorkspacePage').then(({WorkspacePage}) => ({default:WorkspacePage})))

export function Pages() {
  const { user, refresh } = useSession()
  const { run, busy, error } = useAction()
  const { pathname, search } = useLocation()
  if(pathname==='/demo')return <DemoPage/>
  const home = user?.membership ? '/app' : '/onboarding'
  const gate = <Navigate replace to={user ? home : '/login'} />
  const suffix = /^\?invite=[a-f0-9]{64}$/.test(search) ? search : ''
  return <>
    <header className={pathname==='/app'?'workspace-header':undefined}><Link className="brand" to={user ? home : '/'}><img src="/codesk.svg" alt="" />CoDesk</Link>
      {user ? <nav><Link to="/invitations">Invitations</Link><span>{user.name}</span><button className="quiet" disabled={busy} onClick={() => run(async () => { await signOut(); await refresh() })}>Log out</button></nav> :
        <nav><Link to={'/login' + suffix}>Log in</Link><Link className="btn" to={'/signup' + suffix}>{pathname === '/' ? 'Get started' : 'Sign up'}</Link></nav>}</header>
    {error && <p role="alert">{error}</p>}
    <Routes>
      <Route path="/" element={user ? gate : <LandingPage />} />
      <Route path="/login" element={user ? gate : <LoginPage />} />
      <Route path="/signup" element={user ? gate : <SignupPage />} />
      <Route path="/invitations" element={user?<InvitationsPage/>:gate}/>
      <Route path="/invite/:token" element={<InvitationPage />} />
      <Route path="/onboarding" element={user && !user.membership ? <OnboardingPage /> : gate} />
      <Route path="/app" element={user?.membership ? <Suspense fallback={<p role="status">Loading workspace…</p>}><WorkspacePage /></Suspense> : gate} />
      <Route path="/app/settings/organization" element={!user?.membership ? gate : user.membership.role === 'admin' ? <OrganizationSettingsPage /> : <main>Administrator access required. <Link to="/app">Go back</Link></main>} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes></>
}
