import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  HeartPulse,
  Hospital,
  Menu,
  MessageCircleMore,
  ShieldCheck,
  Sparkles,
  Stethoscope
} from 'lucide-react';
import {
  chatWithAssistant,
  checkEligibility,
  clearToken,
  createRequest,
  getAdminStats,
  getCurrentUser,
  getDemandPrediction,
  getDonationHistory,
  getInventory,
  getInventoryReport,
  getRequests,
  login,
  register,
  saveToken,
  submitContact
} from './api';
import type { InventoryItem } from './types';
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from 'recharts';

function App() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [registerForm, setRegisterForm] = useState({ full_name: '', email: '', phone_number: '', password: '', role: 'donor' });
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [chatMessage, setChatMessage] = useState('');
  const [chatReply, setChatReply] = useState('');
  const [requestForm, setRequestForm] = useState({ patient_name: '', blood_group_needed: 'O+', units_required: 2, hospital_name: 'Metro General Hospital', hospital_address: '123 Wellness Ave', contact_number: '5550000', emergency_level: 'urgent' });

  const token = localStorage.getItem('bloodlink_token');
  const userQuery = useQuery({
    queryKey: ['currentUser'],
    queryFn: getCurrentUser,
    enabled: Boolean(token),
    retry: false
  });

  const inventoryQuery = useQuery({ queryKey: ['inventory'], queryFn: getInventory });
  const inventoryReportQuery = useQuery({ queryKey: ['inventoryReport'], queryFn: getInventoryReport });
  const predictionQuery = useQuery({ queryKey: ['prediction', 'O+'], queryFn: () => getDemandPrediction('O+'), enabled: Boolean(token) });
  const requestsQuery = useQuery({ queryKey: ['requests'], queryFn: getRequests, enabled: Boolean(token) });
  const donationHistoryQuery = useQuery({ queryKey: ['donations'], queryFn: getDonationHistory, enabled: Boolean(token) });
  const eligibilityQuery = useQuery({ queryKey: ['eligibility'], queryFn: checkEligibility, enabled: Boolean(token) });
  const adminStatsQuery = useQuery({ queryKey: ['adminStats'], queryFn: getAdminStats, enabled: Boolean(token) && userQuery.data?.role === 'admin' });

  const loginMutation = useMutation({
    mutationFn: () => login(loginForm.email, loginForm.password),
    onSuccess: (data) => {
      saveToken(data.access_token);
      qc.invalidateQueries({ queryKey: ['currentUser'] });
      navigate('/dashboard');
    }
  });

  const registerMutation = useMutation({
    mutationFn: () => register(registerForm),
    onSuccess: () => {
      setAuthMode('login');
      setRegisterForm({ full_name: '', email: '', phone_number: '', password: '', role: 'donor' });
    }
  });

  const contactMutation = useMutation({
    mutationFn: () => submitContact(contactForm),
    onSuccess: () => {
      setContactForm({ name: '', email: '', message: '' });
    }
  });

  const requestMutation = useMutation({
    mutationFn: () => createRequest(requestForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['requests'] });
      setRequestForm({ ...requestForm, patient_name: '', units_required: 2 });
    }
  });

  const chatMutation = useMutation({
    mutationFn: () => chatWithAssistant(chatMessage),
    onSuccess: (data) => {
      setChatReply(data.reply);
      setChatMessage('');
    }
  });

  const handleLogout = () => {
    clearToken();
    qc.clear();
    navigate('/');
  };

  const isAuthenticated = Boolean(token) && !userQuery.isError;
  const currentUser = userQuery.data;

  useEffect(() => {
    if (userQuery.isError && token) {
      clearToken();
    }
  }, [token, userQuery.isError]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-rose-50 to-red-50 text-slate-800">
      <header className="border-b border-red-100 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3 font-semibold text-slate-900">
            <span className="rounded-2xl bg-brand-500 p-2 text-white"><HeartPulse size={18} /></span>
            <span className="text-xl">BloodLink</span>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            <Link className="text-sm font-medium hover:text-brand-600" to="/">Home</Link>
            <Link className="text-sm font-medium hover:text-brand-600" to="/about">About</Link>
            <Link className="text-sm font-medium hover:text-brand-600" to="/ai">AI Assistant</Link>
            <Link className="text-sm font-medium hover:text-brand-600" to="/contact">Contact</Link>
            {isAuthenticated ? (
              <>
                <Link className="text-sm font-medium hover:text-brand-600" to="/dashboard">Dashboard</Link>
                <button onClick={handleLogout} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold">Logout</button>
              </>
            ) : (
              <>
                <Link className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold" to="/login">Login</Link>
                <Link className="rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white" to="/register">Register</Link>
              </>
            )}
          </nav>
          <button className="md:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}><Menu /></button>
        </div>
        {mobileMenuOpen && (
          <div className="border-t border-red-100 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <Link to="/" onClick={() => setMobileMenuOpen(false)}>Home</Link>
              <Link to="/about" onClick={() => setMobileMenuOpen(false)}>About</Link>
              <Link to="/ai" onClick={() => setMobileMenuOpen(false)}>AI Assistant</Link>
              <Link to="/contact" onClick={() => setMobileMenuOpen(false)}>Contact</Link>
              {isAuthenticated ? <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)}>Dashboard</Link> : <Link to="/login" onClick={() => setMobileMenuOpen(false)}>Login</Link>}
            </div>
          </div>
        )}
      </header>

      <Routes>
        <Route path="/" element={<HomePage inventoryQuery={inventoryQuery} />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage contactForm={contactForm} setContactForm={setContactForm} contactMutation={contactMutation} />} />
        <Route path="/ai" element={<AIAssistantPage chatMessage={chatMessage} setChatMessage={setChatMessage} chatReply={chatReply} chatMutation={chatMutation} />} />
        <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <AuthPage authMode={authMode} setAuthMode={setAuthMode} loginForm={loginForm} setLoginForm={setLoginForm} registerForm={registerForm} setRegisterForm={setRegisterForm} loginMutation={loginMutation} registerMutation={registerMutation} />} />
        <Route path="/register" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <AuthPage authMode={authMode} setAuthMode={setAuthMode} loginForm={loginForm} setLoginForm={setLoginForm} registerForm={registerForm} setRegisterForm={setRegisterForm} loginMutation={loginMutation} registerMutation={registerMutation} />} />
        <Route path="/dashboard" element={isAuthenticated ? <DashboardPage currentUser={currentUser} inventoryQuery={inventoryQuery} inventoryReportQuery={inventoryReportQuery} predictionQuery={predictionQuery} requestsQuery={requestsQuery} donationHistoryQuery={donationHistoryQuery} eligibilityQuery={eligibilityQuery} adminStatsQuery={adminStatsQuery} requestForm={requestForm} setRequestForm={setRequestForm} requestMutation={requestMutation} /> : <Navigate to="/login" replace />} />
      </Routes>
    </div>
  );
}

function HomePage({ inventoryQuery }: { inventoryQuery: ReturnType<typeof useQuery> }) {
  const items = (inventoryQuery.data || []) as InventoryItem[];
  const totalUnits = items.reduce((sum, item) => sum + item.available_units, 0);

  return (
    <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <section className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="rounded-[32px] border border-red-100 bg-white/90 p-8 shadow-xl shadow-red-100">
          <div className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1 text-sm font-semibold text-brand-600"><Sparkles size={16} /> AI-powered blood network</div>
          <h1 className="mt-6 text-4xl font-black tracking-tight text-slate-900 sm:text-6xl">Modern blood donation management for every community.</h1>
          <p className="mt-6 max-w-2xl text-lg text-slate-600">Coordinate donors, hospitals, and blood banks with a secure platform that supports emergency requests, matching, and real-time inventory insight.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="rounded-full bg-brand-500 px-6 py-3 font-semibold text-white">Become a donor</Link>
            <Link to="/ai" className="rounded-full border border-slate-200 px-6 py-3 font-semibold text-slate-700">Try the AI assistant</Link>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="rounded-[32px] border border-red-100 bg-gradient-to-br from-brand-500 to-red-700 p-8 text-white shadow-xl">
          <div className="flex items-center gap-3 text-sm font-medium text-red-100"><Hospital size={18} /> Live network status</div>
          <div className="mt-8 space-y-4">
            <div className="rounded-2xl bg-white/15 p-4">
              <p className="text-sm text-red-100">Available units</p>
              <p className="mt-2 text-4xl font-semibold">{totalUnits}</p>
            </div>
            <div className="rounded-2xl bg-white/15 p-4">
              <p className="text-sm text-red-100">Security-first workflow</p>
              <p className="mt-1 text-sm">JWT auth, role-based access, audit-friendly requests.</p>
            </div>
          </div>
        </motion.div>
      </section>

      <section className="mt-12 grid gap-6 md:grid-cols-3">
        <FeatureCard icon={<ShieldCheck size={24} />} title="Secure by design" text="JWT authentication, role-aware dashboards, and encryption-ready workflows for every stakeholder." />
        <FeatureCard icon={<Stethoscope size={24} />} title="Hospital-ready" text="Create emergency requests and match nearby donors in seconds." />
        <FeatureCard icon={<MessageCircleMore size={24} />} title="AI assistant" text="Ask about eligibility, compatibility, and donor guidance with Gemini-backed assistance." />
      </section>
    </main>
  );
}

function AboutPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-[32px] border border-red-100 bg-white p-10 shadow-lg">
        <h1 className="text-3xl font-black text-slate-900">Built for rapid life-saving coordination.</h1>
        <p className="mt-4 text-lg text-slate-600">BloodLink combines modern web architecture and healthcare workflows so hospitals and blood banks can respond faster and donors can stay informed.</p>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {['AI matchmaking', 'Donation history tracking', 'Inventory awareness', 'Emergency dispatch'].map((item) => (
            <div key={item} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">{item}</div>
          ))}
        </div>
      </div>
    </main>
  );
}

function ContactPage({ contactForm, setContactForm, contactMutation }: any) {
  return (
    <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="rounded-[32px] border border-red-100 bg-white p-8 shadow-lg">
          <h1 className="text-3xl font-black text-slate-900">Let’s talk.</h1>
          <p className="mt-4 text-slate-600">Whether you are a hospital, donor, or blood bank, we are ready to help you get set up quickly.</p>
        </div>
        <form className="rounded-[32px] border border-red-100 bg-white p-8 shadow-lg" onSubmit={(e) => { e.preventDefault(); contactMutation.mutate(); }}>
          <input className="mb-4 w-full rounded-2xl border border-slate-200 px-4 py-3" placeholder="Your name" value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} />
          <input className="mb-4 w-full rounded-2xl border border-slate-200 px-4 py-3" placeholder="Email" value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} />
          <textarea className="mb-4 min-h-[140px] w-full rounded-2xl border border-slate-200 px-4 py-3" placeholder="How can we help?" value={contactForm.message} onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })} />
          <button className="rounded-full bg-brand-500 px-6 py-3 font-semibold text-white" type="submit">Send message</button>
        </form>
      </div>
    </main>
  );
}

function AIAssistantPage({ chatMessage, setChatMessage, chatReply, chatMutation }: any) {
  return (
    <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-[32px] border border-red-100 bg-white p-8 shadow-lg">
        <div className="flex items-center gap-3"><Sparkles className="text-brand-500" /><h1 className="text-3xl font-black text-slate-900">BloodLink AI Assistant</h1></div>
        <p className="mt-4 text-slate-600">Ask about eligibility, blood compatibility, emergencies, or donor guidance. Gemini support is enabled when a key is configured.</p>
        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="whitespace-pre-wrap text-sm text-slate-700">{chatReply || 'Try: “Can I donate if I had a tattoo last month?”'}</div>
        </div>
        <div className="mt-6 flex gap-3">
          <input className="flex-1 rounded-2xl border border-slate-200 px-4 py-3" value={chatMessage} onChange={(e) => setChatMessage(e.target.value)} placeholder="Ask the assistant" />
          <button className="rounded-full bg-brand-500 px-5 py-3 font-semibold text-white" onClick={() => chatMutation.mutate()}>Send</button>
        </div>
      </div>
    </main>
  );
}

function AuthPage({ authMode, setAuthMode, loginForm, setLoginForm, registerForm, setRegisterForm, loginMutation, registerMutation }: any) {
  return (
    <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="rounded-[32px] border border-red-100 bg-white p-8 shadow-lg">
          <h1 className="text-3xl font-black text-slate-900">Access your dashboard</h1>
          <p className="mt-4 text-slate-600">Register as a donor, hospital, blood bank, or admin and start creating a measurable impact.</p>
        </div>
        <div className="rounded-[32px] border border-red-100 bg-white p-8 shadow-lg">
          <div className="mb-6 flex rounded-full bg-slate-100 p-1">
            <button onClick={() => setAuthMode('login')} className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold ${authMode === 'login' ? 'bg-brand-500 text-white' : 'text-slate-600'}`}>Login</button>
            <button onClick={() => setAuthMode('register')} className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold ${authMode === 'register' ? 'bg-brand-500 text-white' : 'text-slate-600'}`}>Register</button>
          </div>
          {authMode === 'login' ? (
            <div className="space-y-4">
              <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} placeholder="Email" />
              <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" type="password" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} placeholder="Password" />
              <button onClick={() => loginMutation.mutate()} className="w-full rounded-full bg-brand-500 px-4 py-3 font-semibold text-white">Sign in</button>
            </div>
          ) : (
            <div className="space-y-4">
              <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={registerForm.full_name} onChange={(e) => setRegisterForm({ ...registerForm, full_name: e.target.value })} placeholder="Full name" />
              <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={registerForm.email} onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })} placeholder="Email" />
              <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={registerForm.phone_number} onChange={(e) => setRegisterForm({ ...registerForm, phone_number: e.target.value })} placeholder="Phone number" />
              <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" type="password" value={registerForm.password} onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })} placeholder="Password" />
              <select className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={registerForm.role} onChange={(e) => setRegisterForm({ ...registerForm, role: e.target.value })}>
                <option value="donor">Donor</option>
                <option value="hospital">Hospital</option>
                <option value="blood_bank">Blood bank</option>
              </select>
              <button onClick={() => registerMutation.mutate()} className="w-full rounded-full bg-brand-500 px-4 py-3 font-semibold text-white">Create account</button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function DashboardPage({ currentUser, inventoryQuery, inventoryReportQuery, predictionQuery, requestsQuery, donationHistoryQuery, eligibilityQuery, adminStatsQuery, requestForm, setRequestForm, requestMutation }: any) {
  const role = currentUser?.role;
  const inventoryItems = (inventoryQuery.data || []) as InventoryItem[];
  const chartData = inventoryItems.map((item) => ({ name: item.blood_group, units: item.available_units }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-[32px] border border-red-100 bg-white p-6 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-brand-600">{role} workspace</p>
            <h1 className="mt-2 text-3xl font-black text-slate-900">Welcome back, {currentUser?.full_name || 'there'}.</h1>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">{currentUser?.email}</div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-3xl bg-slate-900 p-6 text-white">
            <p className="text-sm text-slate-400">Availability</p>
            <p className="mt-2 text-3xl font-semibold">{inventoryReportQuery.data?.total_available_units || 0} units</p>
            <p className="mt-2 text-sm text-slate-300">{inventoryReportQuery.data?.low_stock_alerts?.length || 0} low-stock alerts</p>
          </div>
          <div className="rounded-3xl border border-red-100 bg-rose-50 p-6">
            <p className="text-sm text-slate-600">Eligibility</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{eligibilityQuery.data?.eligible ? 'Eligible now' : 'Cooling off'}</p>
            <p className="mt-2 text-sm text-slate-600">Next eligible: {eligibilityQuery.data?.next_eligible_date || 'Now'}</p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-3xl border border-slate-200 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Inventory overview</h2>
              <span className="text-sm text-slate-500">Live stock</span>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Bar dataKey="units" fill="#dc2626" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="rounded-3xl border border-slate-200 p-5">
            <h2 className="text-xl font-semibold">AI forecasts</h2>
            <p className="mt-4 text-sm text-slate-600">{predictionQuery.data?.alert_message || 'Demand outlook is stable for O+ inventory.'}</p>
            <div className="mt-6 space-y-3">
              {(predictionQuery.data?.predicted_demand || []).slice(0, 3).map((v: number, index: number) => (
                <div key={index} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3"> <span>Month {index + 1}</span><span className="font-semibold">{v} units</span></div>
              ))}
            </div>
          </div>
        </div>

        {role === 'donor' && (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 p-5">
              <h2 className="text-xl font-semibold">Donation history</h2>
              <div className="mt-4 space-y-3">
                {(donationHistoryQuery.data || []).slice(0, 4).map((item: any) => (
                  <div key={item._id} className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">{item.status} • {item.quantity} unit • {item.donation_date}</div>
                ))}
              </div>
            </div>
            <div className="rounded-3xl border border-slate-200 p-5">
              <h2 className="text-xl font-semibold">Emergency readiness</h2>
              <p className="mt-3 text-sm text-slate-600">Your profile is ready to respond to urgent requests when eligible.</p>
              <div className="mt-4 rounded-2xl bg-rose-50 p-4 text-sm text-slate-700">{eligibilityQuery.data?.eligible ? 'You can donate now.' : `Next eligible date: ${eligibilityQuery.data?.next_eligible_date}`}</div>
            </div>
          </div>
        )}

        {role === 'hospital' && (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 p-5">
              <h2 className="text-xl font-semibold">Create emergency request</h2>
              <div className="mt-4 space-y-3">
                <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={requestForm.patient_name} onChange={(e) => setRequestForm({ ...requestForm, patient_name: e.target.value })} placeholder="Patient name" />
                <select className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={requestForm.blood_group_needed} onChange={(e) => setRequestForm({ ...requestForm, blood_group_needed: e.target.value })}>
                  {['O+','O-','A+','A-','B+','B-','AB+','AB-'].map((group) => <option key={group} value={group}>{group}</option>)}
                </select>
                <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" type="number" value={requestForm.units_required} onChange={(e) => setRequestForm({ ...requestForm, units_required: Number(e.target.value) })} />
                <button onClick={() => requestMutation.mutate()} className="rounded-full bg-brand-500 px-5 py-3 font-semibold text-white">Submit request</button>
              </div>
            </div>
            <div className="rounded-3xl border border-slate-200 p-5">
              <h2 className="text-xl font-semibold">Active requests</h2>
              <div className="mt-4 space-y-3">
                {(requestsQuery.data || []).slice(0, 4).map((item: any) => (
                  <div key={item._id} className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">{item.patient_name} • {item.blood_group_needed} • {item.status}</div>
                ))}
              </div>
            </div>
          </div>
        )}

        {role === 'blood_bank' && (
          <div className="mt-8 rounded-3xl border border-slate-200 p-5">
            <h2 className="text-xl font-semibold">Inventory operations</h2>
            <p className="mt-2 text-sm text-slate-600">This workspace is ready for stock updates, expiry tracking, and low-stock alerts.</p>
          </div>
        )}

        {role === 'admin' && (
          <div className="mt-8 rounded-3xl border border-slate-200 p-5">
            <h2 className="text-xl font-semibold">Admin analytics</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Total users</p><p className="text-2xl font-semibold">{adminStatsQuery.data?.counters?.total_users || 0}</p></div>
              <div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Active requests</p><p className="text-2xl font-semibold">{adminStatsQuery.data?.counters?.active_requests || 0}</p></div>
              <div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Completed donations</p><p className="text-2xl font-semibold">{adminStatsQuery.data?.counters?.completed_donations || 0}</p></div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function FeatureCard({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="rounded-[24px] border border-red-100 bg-white p-6 shadow-sm shadow-red-100">
      <div className="mb-4 inline-flex rounded-full bg-red-50 p-3 text-brand-600">{icon}</div>
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
    </div>
  );
}

export default App;
