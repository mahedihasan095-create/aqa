// Anwarul Quran Academy Management System - Main Application Component
import React, { useState, useEffect } from 'react';
import { Student, Result, ViewType, Notice } from './types';
import TeacherPanel from './components/TeacherPanel';
import StudentPanel from './components/StudentPanel';
import Dashboard from './components/Dashboard';
import Navbar from './components/Navbar';
import { PWAInstallPrompt, usePWAInstall } from './components/PWAInstallPrompt';
import { supabase } from './supabase';

const App: React.FC = () => {
  const [view, setView] = useState<ViewType>('DASHBOARD');
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [subjects, setSubjects] = useState<Record<string, string[]>>({});
  const [notices, setNotices] = useState<Notice[]>([]);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('school_dark_mode');
      if (saved !== null) return JSON.parse(saved) === true;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });
  const [isDataInitialized, setIsDataInitialized] = useState<boolean>(false);
  const [principalSignature, setPrincipalSignature] = useState<string>('');
  const [schoolLogo, setSchoolLogo] = useState<string>('');
  const [slideshowImages, setSlideshowImages] = useState<{url: string, title: string}[]>([]);
  const [dailyVisits, setDailyVisits] = useState<number>(0);
  const [totalVisits, setTotalVisits] = useState<number>(0);
  
  // Supabase Auth State
  const [user, setUser] = useState<any>(null);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  
  // PWA Install Hook
  const { isInstallable, isInstalled, isIOS, triggerInstall } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState<boolean>(false);

  const handleSupabaseError = (error: any, action: string) => {
    console.error(`Supabase Error (${action}):`, error);
    
    // Handle stale session/token errors
    if (error.message?.includes('Refresh Token') || error.status === 400 || error.code === 'PGRST301') {
      supabase.auth.signOut().catch(() => {}).then(() => {
        setUser(null);
      });
      return;
    }

    // Do NOT trigger disruptive alert popups for background data fetching calls
    if (action.startsWith('Fetching')) {
      return;
    }

    if (error.code === '42501') {
      console.warn(`Supabase RLS Permission notice for ${action}: Policy set required on Supabase.`);
    } else {
      console.warn(`Supabase error for ${action}:`, error.message || error);
    }
  };

  const saveStudents = (updated: Student[]) => {
    setStudents(updated);
    try { localStorage.setItem('academy_students', JSON.stringify(updated)); } catch (e) {}
  };

  const saveResults = (updated: Result[]) => {
    setResults(updated);
    try { localStorage.setItem('academy_results', JSON.stringify(updated)); } catch (e) {}
  };

  const upsertResultsSafe = async (payload: Result[], actionLabel: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('results').upsert(payload);
    if (!error) return;

    const errText = `${error.message || ''} ${error.details || ''}`.toLowerCase();
    if (error.code === '22P02' || errText.includes('integer')) {
      // Fallback if the DB totalMarks column is integer: keep exact decimals inside `marks` JSON
      const fallbackPayload = payload.map(r => ({
        ...r,
        totalMarks: Math.floor(Number(r.totalMarks) + 1e-9),
      }));
      const { error: retryError } = await supabase.from('results').upsert(fallbackPayload);
      if (retryError) handleSupabaseError(retryError, actionLabel);
      return;
    }

    handleSupabaseError(error, actionLabel);
  };

  const saveSubjects = (updated: Record<string, string[]>) => {
    setSubjects(updated);
    try { localStorage.setItem('academy_subjects', JSON.stringify(updated)); } catch (e) {}
  };

  const saveNotices = (updated: Notice[]) => {
    setNotices(updated);
    try { localStorage.setItem('academy_notices', JSON.stringify(updated)); } catch (e) {}
  };

  const fetchAllData = async () => {
    // 1. Load cached local storage values immediately so UI is always responsive & backed up
    const localSt = localStorage.getItem('academy_students');
    if (localSt) {
      try { setStudents(JSON.parse(localSt)); } catch (e) {}
    }
    const localRes = localStorage.getItem('academy_results');
    if (localRes) {
      try { setResults(JSON.parse(localRes)); } catch (e) {}
    }
    const localSub = localStorage.getItem('academy_subjects');
    if (localSub) {
      try { setSubjects(JSON.parse(localSub)); } catch (e) {}
    }
    const localNot = localStorage.getItem('academy_notices');
    if (localNot) {
      try { setNotices(JSON.parse(localNot)); } catch (e) {}
    }
    const localSig = localStorage.getItem('academy_principal_signature');
    if (localSig) setPrincipalSignature(localSig);
    const localLogo = localStorage.getItem('academy_school_logo');
    if (localLogo) setSchoolLogo(localLogo);

    if (!supabase) {
      setIsDataInitialized(true);
      return;
    }

    try {
      const [
        studentsRes,
        resultsRes,
        subjectsRes,
        noticesRes,
        settingsRes
      ] = await Promise.all([
        supabase.from('students').select('*'),
        supabase.from('results').select('*'),
        supabase.from('subjects').select('*'),
        supabase.from('notices').select('*').order('id', { ascending: false }),
        supabase.from('app_settings').select('*')
      ]).catch((err) => [
        { data: null, error: err },
        { data: null, error: err },
        { data: null, error: err },
        { data: null, error: err },
        { data: null, error: err }
      ]);

      if (studentsRes?.error) handleSupabaseError(studentsRes.error, 'Fetching Students');
      if (resultsRes?.error) handleSupabaseError(resultsRes.error, 'Fetching Results');

      if (studentsRes?.data && Array.isArray(studentsRes.data) && studentsRes.data.length > 0) {
        saveStudents(studentsRes.data);
      }
      if (resultsRes?.data && Array.isArray(resultsRes.data) && resultsRes.data.length > 0) {
        saveResults(resultsRes.data);
      }
      if (subjectsRes?.data && Array.isArray(subjectsRes.data) && subjectsRes.data.length > 0) {
        const subMap: Record<string, string[]> = {};
        subjectsRes.data.forEach((row: any) => {
          subMap[row.class] = row.subjects;
        });
        saveSubjects(subMap);
      }
      if (noticesRes?.data && Array.isArray(noticesRes.data) && noticesRes.data.length > 0) {
        saveNotices(noticesRes.data);
      }
      if (settingsRes?.data && Array.isArray(settingsRes.data)) {
        const sigSetting = settingsRes.data.find((s: any) => s.key === 'principal_signature');
        const logoSetting = settingsRes.data.find((s: any) => s.key === 'school_logo');
        const slideshowSetting = settingsRes.data.find((s: any) => s.key === 'slideshow_images');
        
        if (sigSetting?.value) {
          setPrincipalSignature(sigSetting.value);
          localStorage.setItem('academy_principal_signature', sigSetting.value);
        }
        if (logoSetting?.value) {
          setSchoolLogo(logoSetting.value);
          localStorage.setItem('academy_school_logo', logoSetting.value);
        }
        if (slideshowSetting?.value) {
          try {
            const parsed = JSON.parse(slideshowSetting.value);
            if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'string') {
              setSlideshowImages(parsed.map((url: string) => ({ url, title: '' })));
            } else {
              setSlideshowImages(parsed);
            }
          } catch (e) {
            console.error('Error parsing slideshow images:', e);
          }
        }
      }
    } catch (error) {
      console.error('Data fetch error:', error);
    } finally {
      setIsDataInitialized(true);
    }
  };

  const trackVisit = async () => {
    if (!supabase) return;
    const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
    
    try {
      // Fetch current stats from app_settings
      const { data: settingsData } = await supabase.from('app_settings').select('*');
      const statsSetting = settingsData?.find(s => s.key === 'visitor_stats');
      
      let stats = { total: 0, daily: {} as Record<string, number> };
      if (statsSetting && statsSetting.value) {
        try {
          stats = JSON.parse(statsSetting.value);
        } catch (e) {
          console.error('Error parsing visitor stats:', e);
        }
      }

      // Check if we already counted this session
      const sessionCounted = sessionStorage.getItem('visit_counted');
      
      if (!sessionCounted) {
        stats.total = (stats.total || 0) + 1;
        stats.daily[today] = (stats.daily[today] || 0) + 1;
        
        // Keep only last 30 days of daily stats to keep the JSON small
        const dates = Object.keys(stats.daily).sort();
        if (dates.length > 30) {
          const toDelete = dates.slice(0, dates.length - 30);
          toDelete.forEach(d => delete stats.daily[d]);
        }

        await supabase.from('app_settings').upsert({ key: 'visitor_stats', value: JSON.stringify(stats) });
        sessionStorage.setItem('visit_counted', 'true');
      }

      setDailyVisits(stats.daily[today] || 0);
      setTotalVisits(stats.total || 0);
    } catch (err) {
      console.error('Visit tracking error:', err);
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.error('Auth session error:', error);
          if (error.message.includes('Refresh Token') || error.status === 400) {
            await supabase.auth.signOut();
            setUser(null);
          }
        } else {
          setUser(session?.user ?? null);
        }
      } catch (err) {
        console.error('Unexpected auth error:', err);
      } finally {
        // Fetch data after auth session is determined
        fetchAllData();
      }
    };

    initAuth();

    // Listen for Auth Changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const newUser = session?.user ?? null;
      setUser(newUser);
      
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        fetchAllData();
      }
      
      if (event === 'SIGNED_OUT') {
        setUser(null);
        // Clear sensitive data on logout
        setStudents([]);
        setResults([]);
        fetchAllData(); // Fetch public data
      }
    });

    trackVisit();
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
    try {
      localStorage.setItem('school_dark_mode', JSON.stringify(darkMode));
    } catch (e) {}
  }, [darkMode]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: loginPassword,
    });
    if (error) {
      setLoginError('ইমেইল বা পাসওয়ার্ড ভুল!');
      setIsLoggingIn(false);
    } else {
      setShowLoginModal(false);
      setLoginEmail('');
      setLoginPassword('');
      setView('TEACHER_DASHBOARD');
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setView('DASHBOARD');
  };

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-300 ${darkMode ? 'dark bg-gray-950 text-gray-100' : 'bg-gray-50 text-gray-800'}`}>
      <Navbar 
        currentView={view} 
        setView={(v) => {
          if (v === 'TEACHER_DASHBOARD' && !user) setShowLoginModal(true);
          else setView(v);
        }} 
        darkMode={darkMode} 
        setDarkMode={setDarkMode}
        isTeacherAuthenticated={!!user}
        onLogout={handleLogout}
        logo={schoolLogo}
        canInstall={!isInstalled}
        onInstallApp={() => triggerInstall(() => setShowIOSModal(true))}
      />
      
      <main className="flex-grow container mx-auto px-4 py-8 max-w-7xl">
        {!isDataInitialized ? (
          <div className="flex flex-col items-center justify-center py-32">
            <div className="relative w-64 h-48 flex flex-col items-center justify-center">
              {/* Academy Building in Background */}
              <div className="absolute top-0 opacity-10 dark:opacity-5">
                <i className="fas fa-school text-[120px] text-indigo-900 dark:text-white"></i>
              </div>
              
              {/* Running Student Animation */}
              <div className="relative z-10 flex flex-col items-center">
                <div className="animate-student-run">
                  <div className="relative">
                    <i className="fas fa-user-graduate text-6xl text-indigo-600 drop-shadow-lg"></i>
                    {/* Backpack detail */}
                    <div className="absolute -left-1 top-4 w-3 h-6 bg-indigo-800 rounded-full opacity-40"></div>
                  </div>
                </div>
                
                {/* Moving Ground Effect */}
                <div className="mt-2 w-40 h-1 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden relative">
                  <div className="absolute inset-0 animate-ground opacity-50"></div>
                </div>
              </div>

              {/* Floating Books/Knowledge Icons */}
              <div className="absolute top-4 right-4 animate-bounce delay-100">
                <i className="fas fa-book text-indigo-400/40 text-xl"></i>
              </div>
              <div className="absolute bottom-12 left-4 animate-bounce delay-300">
                <i className="fas fa-pencil-alt text-amber-400/40 text-xl"></i>
              </div>
            </div>
            
            <div className="mt-12 text-center space-y-3">
              <div className="flex items-center justify-center gap-2">
                {/* Removed lines */}
                <h2 className="text-2xl font-black text-indigo-900 dark:text-indigo-300">
                  আনওয়ারুল কুরআন একাডেমী
                </h2>
                {/* Removed lines */}
              </div>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-[4px] flex items-center justify-center gap-2">
                <span className="inline-block w-2 h-2 bg-indigo-500 rounded-full animate-pulse"></span>
                জ্ঞানের পথে যাত্রা...
                <span className="inline-block w-2 h-2 bg-indigo-500 rounded-full animate-pulse delay-75"></span>
              </p>
            </div>
            
            {/* Progress bar simulation */}
            <div className="mt-10 w-56 h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden relative">
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-indigo-700 rounded-full animate-loading-bar w-1/3"></div>
            </div>
          </div>
        ) : view === 'DASHBOARD' ? (
          <Dashboard 
            setView={(v) => (v === 'TEACHER_DASHBOARD' && !user) ? setShowLoginModal(true) : setView(v)} 
            studentCount={students.length} 
            notices={notices} 
            slideshowImages={slideshowImages}
            canInstall={!isInstalled}
            onInstallApp={() => triggerInstall(() => setShowIOSModal(true))}
          />
        ) : view === 'TEACHER_DASHBOARD' ? (
          <TeacherPanel 
            students={students} results={results} subjects={subjects} notices={notices}
            principalSignature={principalSignature}
            schoolLogo={schoolLogo}
            slideshowImages={slideshowImages}
            onUpdateSlideshowImages={async (images: {url: string, title: string}[]) => {
              setSlideshowImages(images);
              try { localStorage.setItem('academy_slideshow_images', JSON.stringify(images)); } catch (e) {}
              if (supabase) {
                const { error } = await supabase.from('app_settings').upsert({ key: 'slideshow_images', value: JSON.stringify(images) });
                if (error) handleSupabaseError(error, 'Slideshow Update');
              }
              return true;
            }}
            onSetSubjectsForClass={async (className, classSubjects) => {
              saveSubjects({ ...subjects, [className]: classSubjects });
              if (supabase) {
                const { error } = await supabase.from('subjects').upsert({ class: className, subjects: classSubjects }, { onConflict: 'class' });
                if (error) handleSupabaseError(error, 'Updating Subjects');
              }
              return true;
            }}
            onAddStudent={async (s) => {
              saveStudents([...students, s]);
              if (supabase) {
                const { error } = await supabase.from('students').insert(s);
                if (error) handleSupabaseError(error, 'Adding Student');
              }
              return true;
            }}
            onAddStudents={async (list) => {
              saveStudents([...students, ...list]);
              if (supabase) {
                const { error } = await supabase.from('students').insert(list);
                if (error) handleSupabaseError(error, 'Importing Students');
              }
              return true;
            }}
            onUpdateStudent={async (s) => {
              saveStudents(students.map(item => item.id === s.id ? s : item));
              if (supabase) {
                const { error } = await supabase.from('students').update(s).eq('id', s.id);
                if (error) handleSupabaseError(error, 'Updating Student');
              }
              return true;
            }}
            onDeleteStudent={async (id) => {
              saveStudents(students.filter(s => s.id !== id));
              if (supabase) {
                const { error } = await supabase.from('students').delete().eq('id', id);
                if (error) handleSupabaseError(error, 'Deleting Student');
              }
              return true;
            }}
            onSaveResult={async (res) => {
              saveResults([...results.filter(r => r.id !== res.id), res]);
              await upsertResultsSafe([res], 'Saving Result');
              return true;
            }}
            onSaveResults={async (list) => {
              const ids = new Set(list.map(l => l.id));
              saveResults([...results.filter(r => !ids.has(r.id)), ...list]);
              await upsertResultsSafe(list, 'Saving Results Bulk');
              return true;
            }}
            onDeleteResult={async (id) => {
              saveResults(results.filter(r => r.id !== id));
              if (supabase) {
                const { error } = await supabase.from('results').delete().eq('id', id);
                if (error) handleSupabaseError(error, 'Deleting Result');
              }
              return true;
            }}
            onDeleteResults={async (ids) => {
              saveResults(results.filter(r => !ids.includes(r.id)));
              if (supabase) {
                const { error } = await supabase.from('results').delete().in('id', ids);
                if (error) handleSupabaseError(error, 'Deleting Results Bulk');
              }
              return true;
            }}
            onUpdateNotices={async (n) => {
              saveNotices(n);
              if (supabase) {
                try { await supabase.from('notices').delete().neq('id', '000'); } catch (e) {}
                const { error } = await supabase.from('notices').insert(n);
                if (error) handleSupabaseError(error, 'Updating Notices');
              }
              return true;
            }}
            onUpdatePassword={async (p) => {
              if (supabase) {
                const { error } = await supabase.auth.updateUser({ password: p });
                if (!error) alert('পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।');
                else handleSupabaseError(error, 'Password Update');
              }
            }}
            onUpdatePrincipalSignature={async (sig) => {
              setPrincipalSignature(sig);
              try { localStorage.setItem('academy_principal_signature', sig); } catch (e) {}
              if (supabase) {
                const { error } = await supabase.from('app_settings').upsert({ key: 'principal_signature', value: sig });
                if (error) handleSupabaseError(error, 'Signature Upload');
              }
              return true;
            }}
            onUpdateSchoolLogo={async (logoBase64) => {
              setSchoolLogo(logoBase64);
              try { localStorage.setItem('academy_school_logo', logoBase64); } catch (e) {}
              if (supabase) {
                const { error } = await supabase.from('app_settings').upsert({ key: 'school_logo', value: logoBase64 });
                if (error) handleSupabaseError(error, 'Logo Update');
              }
              return true;
            }}
            currentPassword=""
          />
        ) : (
          <StudentPanel students={students} results={results} subjects={subjects} principalSignature={principalSignature} logo={schoolLogo} />
        )}
      </main>

      {showLoginModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-indigo-950/80 backdrop-blur-md p-4 animate-fade-in">
          <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-[40px] p-10 shadow-2xl animate-scale-in">
            <div className="text-center mb-8">
              <div className="w-20 h-20 bg-indigo-600 rounded-[24px] flex items-center justify-center mx-auto mb-4 shadow-xl shadow-indigo-500/30">
                <i className="fas fa-user-shield text-3xl text-white"></i>
              </div>
              <h2 className="text-3xl font-black text-gray-900 dark:text-gray-100">শিক্ষক লগইন</h2>
              <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-2 font-bold uppercase tracking-[3px]">Secure Access Portal</p>
            </div>
            
            <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-indigo-500 uppercase ml-2">ইমেইল ঠিকানা</label>
                <input 
                  type="email" 
                  autoFocus 
                  required
                  className="w-full p-4 bg-gray-50 dark:bg-gray-700 border-none focus:ring-2 focus:ring-indigo-600 rounded-2xl outline-none font-bold text-sm transition-all shadow-inner dark:text-white" 
                  placeholder="name@email.com" 
                  value={loginEmail} 
                  onChange={(e) => setLoginEmail(e.target.value)} 
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-indigo-500 uppercase ml-2">গোপন পাসওয়ার্ড</label>
                <input 
                  type="password" 
                  required
                  className="w-full p-4 bg-gray-50 dark:bg-gray-700 border-none focus:ring-2 focus:ring-indigo-600 rounded-2xl outline-none font-bold text-sm transition-all shadow-inner dark:text-white" 
                  placeholder="••••••••" 
                  value={loginPassword} 
                  onChange={(e) => setLoginPassword(e.target.value)} 
                />
              </div>
              
              {loginError && <p className="text-red-500 text-xs font-bold text-center animate-bounce"><i className="fas fa-exclamation-circle mr-1"></i> {loginError}</p>}
              
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setShowLoginModal(false)} className="flex-1 py-4 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-2xl font-black hover:bg-gray-200 transition-colors">বাতিল</button>
                <button type="submit" disabled={isLoggingIn} className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-600/30 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 active:scale-95">
                  {isLoggingIn ? <i className="fas fa-spinner animate-spin"></i> : <i className="fas fa-sign-in-alt"></i>} লগইন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* iOS Safari Installation Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in no-print">
          <div className="bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4 border border-gray-100 dark:border-gray-700">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-indigo-600 rounded-2xl mx-auto flex items-center justify-center shadow-lg shadow-indigo-600/30 p-2">
                <img src="/favicon.svg" alt="App Icon" className="w-full h-full object-contain" />
              </div>
              <h3 className="text-lg font-black">আইফোনে অ্যাপ ইন্সটল করার নিয়ম</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">সাফারি ব্রাউজারে নিচের ধাপগুলো অনুসরণ করুন:</p>
            </div>

            <div className="space-y-3 bg-gray-50 dark:bg-gray-700/50 p-4 rounded-2xl text-xs font-bold text-gray-700 dark:text-gray-300">
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0">১</span>
                <span>সাফারি ব্রাউজারের নিচে <strong>শেয়ার আইকন</strong> (<i className="fas fa-arrow-up-from-bracket text-indigo-600"></i>) বাটনে ট্যাপ করুন।</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0">২</span>
                <span>নিচে স্ক্রল করে <strong>'Add to Home Screen'</strong> (হোম স্ক্রিনে যোগ করুন) অপশনটি নির্বাচন করুন।</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0">৩</span>
                <span>উপরে ডানপাশে <strong>'Add'</strong> চাপুন। অ্যাপটি আপনার ফোনে ইনস্টল হয়ে যাবে!</span>
              </div>
            </div>

            <button
              onClick={() => setShowIOSModal(false)}
              className="w-full py-3 bg-indigo-600 text-white rounded-xl font-black text-xs hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-600/30"
            >
              ঠিক আছে, বুঝেছি
            </button>
          </div>
        </div>
      )}

      {/* PWA Install Banner */}
      <PWAInstallPrompt />

      <footer className="bg-white dark:bg-gray-950 py-12 no-print">
        <div className="container mx-auto px-4 flex flex-col md:flex-row justify-between items-center text-[10px] font-black text-gray-400 uppercase tracking-[2px]">
          <div className="mb-6 md:mb-0 flex items-center gap-4">
             <div className="w-8 h-8 bg-indigo-600/10 rounded-lg flex items-center justify-center">
                <i className="fas fa-code text-indigo-600"></i>
             </div>
             Powered by <span className="text-indigo-600">Internet Seba</span>
          </div>
          
          <div className="flex flex-col items-center md:items-end gap-4">
            <div className="flex items-center gap-4 text-[9px] font-bold text-gray-500 bg-gray-50 dark:bg-gray-900/50 px-5 py-2.5 rounded-full shadow-inner">
              <div className="flex items-center gap-2">
                <i className="fas fa-calendar-day text-indigo-500"></i>
                আজকের ভিজিটর: <span className="text-indigo-600 dark:text-indigo-400 text-xs">{dailyVisits}</span>
              </div>
              {/* Removed line */}
              <div className="flex items-center gap-2">
                <i className="fas fa-users text-indigo-500"></i>
                সর্বমোট ভিজিটর: <span className="text-indigo-600 dark:text-indigo-400 text-xs">{totalVisits}</span>
              </div>
            </div>
            <div>&copy; {new Date().getFullYear()} আনওয়ারুল কুরআন একাডেমী</div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;