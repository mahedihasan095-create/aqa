
import React, { useState } from 'react';
import { ViewType, Notice } from '../types';

interface DashboardProps {
  setView: (view: ViewType) => void;
  studentCount: number;
  notices: Notice[];
  slideshowImages?: {url: string, title: string}[];
  onInstallApp?: () => void;
  canInstall?: boolean;
}

const Dashboard: React.FC<DashboardProps> = ({ setView, studentCount, notices, slideshowImages = [], onInstallApp, canInstall }) => {
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);

  React.useEffect(() => {
    if (slideshowImages.length > 1) {
      const timer = setInterval(() => {
        setCurrentSlide(prev => (prev + 1) % slideshowImages.length);
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [slideshowImages.length]);

  return (
    <div className="max-w-5xl mx-auto space-y-4 animate-fade-in pb-10 px-2">
      {/* Notice Marquee */}
      {notices.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-full shadow-sm overflow-hidden flex items-center h-10 no-print">
          <div className="bg-amber-500 text-white px-4 h-full flex items-center gap-1 shrink-0 z-10 shadow-[4px_0_8px_rgba(0,0,0,0.1)]">
            <i className="fas fa-bullhorn text-xs animate-pulse"></i>
            <span className="text-xs font-black whitespace-nowrap">নোটিশ:</span>
          </div>
          <div className="flex-grow overflow-hidden relative h-full flex items-center">
            <div className="animate-marquee whitespace-nowrap py-1">
              {/* Double the notices for seamless looping */}
              {[...notices, ...notices].map((notice, idx) => {
                const isLong = notice.text.length > 60;
                const displayMsg = isLong ? `${notice.text.substring(0, 60)}... বিস্তারিত` : notice.text;
                return (
                  <button
                    key={`${notice.id}-${idx}`}
                    onClick={() => setSelectedNotice(notice)}
                    className="text-xs font-bold text-gray-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors mx-6 flex items-center shrink-0"
                  >
                    {displayMsg} <span className="text-amber-500 ml-1">({notice.date})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Slideshow Section */}
      {slideshowImages.length > 0 && (
        <div className="relative w-full aspect-[2/1] md:aspect-[2.5/1] rounded-[32px] overflow-hidden shadow-2xl group bg-gray-200 dark:bg-gray-800">
          {slideshowImages.map((slide, idx) => (
            <div 
              key={idx}
              className={`absolute inset-0 transition-all duration-1000 ease-in-out transform ${
                idx === currentSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
              }`}
            >
              <img 
                src={slide.url} 
                alt={slide.title || `Slide ${idx + 1}`} 
                className="w-full h-full object-cover object-center"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
              
              {/* Animated Title */}
              {slide.title && (
                <div className={`absolute bottom-10 left-0 right-0 px-6 md:px-12 transition-all duration-700 delay-300 transform ${
                  idx === currentSlide ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
                }`}>
                  <h2 className="text-white text-lg md:text-3xl font-black drop-shadow-lg text-center md:text-left">
                    {slide.title}
                  </h2>
                </div>
              )}
            </div>
          ))}
          
          {/* Slide Indicators */}
          {slideshowImages.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
              {slideshowImages.map((_, idx) => (
                <button 
                  key={idx}
                  onClick={() => setCurrentSlide(idx)}
                  className={`w-2 h-2 rounded-full transition-all ${
                    idx === currentSlide ? 'bg-white w-6' : 'bg-white/40 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Navigation Arrows */}
          {slideshowImages.length > 1 && (
            <>
              <button 
                onClick={() => setCurrentSlide(prev => (prev - 1 + slideshowImages.length) % slideshowImages.length)}
                className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/20 backdrop-blur-md text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/40"
              >
                <i className="fas fa-chevron-left"></i>
              </button>
              <button 
                onClick={() => setCurrentSlide(prev => (prev + 1) % slideshowImages.length)}
                className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/20 backdrop-blur-md text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/40"
              >
                <i className="fas fa-chevron-right"></i>
              </button>
            </>
          )}
        </div>
      )}

      {/* Hero Section - Super Compressed */}
      <div className="bg-gradient-to-br from-indigo-900 to-indigo-700 dark:from-gray-800 dark:to-gray-900 p-4 md:p-6 rounded-[28px] shadow-xl relative overflow-hidden">
        <div className="relative z-10 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-grow">
            <span className="inline-block px-2 py-0.5 bg-white/20 backdrop-blur-md rounded-full text-[8px] font-black uppercase tracking-[1px] mb-2">প্রতিষ্ঠিত ২০১৯</span>
            <h1 className="text-xl md:text-3xl font-black mb-1 leading-tight drop-shadow-lg">
              আনওয়ারুল কুরআন একাডেমী
            </h1>
            <p className="text-indigo-100 text-[11px] md:text-xs leading-relaxed max-w-2xl font-medium opacity-90 line-clamp-1 md:line-clamp-2">
              পবিত্র কুরআন ও সুন্নাহর আলোকে জীবন গড়ার লক্ষ্যে আধুনিক প্রযুক্তি ও নৈতিক শিক্ষার এক অপূর্ব সমন্বয়।
            </p>
          </div>
          
          <div className="flex items-center gap-3 shrink-0">
             <div className="flex items-center gap-2 px-3 py-2 bg-indigo-600/50 backdrop-blur-md rounded-xl">
                <div className="w-7 h-7 bg-indigo-400/30 rounded-full flex items-center justify-center">
                   <i className="fas fa-users text-white text-[10px]"></i>
                </div>
                <div className="text-left">
                   <div className="text-sm font-black leading-none">{studentCount}</div>
                   <div className="text-[8px] uppercase font-bold opacity-70">শিক্ষার্থী</div>
                </div>
             </div>
             <button 
               onClick={() => setView('STUDENT_PORTAL')}
               className="px-5 py-2.5 bg-white dark:bg-gray-700 text-indigo-700 dark:text-indigo-200 rounded-xl font-black shadow-lg hover:bg-indigo-50 dark:hover:bg-gray-600 transition-all flex items-center gap-2 text-[11px]"
             >
               ফলাফল দেখুন
               <i className="fas fa-arrow-right text-[10px]"></i>
             </button>
          </div>
        </div>
        <div className="absolute -bottom-6 -right-6 opacity-5 transform -rotate-12 pointer-events-none scale-75">
          <i className="fas fa-book-quran text-[150px] text-white"></i>
        </div>
      </div>

      {/* Action Cards */}
      <div className={`grid gap-3 ${canInstall && onInstallApp ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
        <div 
          onClick={() => setView('TEACHER_DASHBOARD')}
          className="group cursor-pointer bg-white dark:bg-gray-800 p-3 md:p-4 rounded-[20px] shadow-sm transition-all flex items-center gap-3 border border-gray-100 dark:border-gray-700/50 hover:border-indigo-500/30"
        >
          <div className="bg-indigo-50 dark:bg-indigo-900/40 w-10 h-10 rounded-lg flex items-center justify-center group-hover:bg-indigo-600 transition-colors shrink-0">
            <i className="fas fa-chalkboard-teacher text-sm text-indigo-600 dark:text-indigo-400 group-hover:text-white"></i>
          </div>
          <div>
            <h2 className="text-sm font-black text-gray-900 dark:text-gray-100 leading-none">শিক্ষক প্যানেল</h2>
            <p className="text-[9px] text-gray-500 dark:text-gray-400 mt-1">ম্যানেজমেন্ট পোর্টাল</p>
          </div>
        </div>

        <div 
          onClick={() => setView('STUDENT_PORTAL')}
          className="group cursor-pointer bg-white dark:bg-gray-800 p-3 md:p-4 rounded-[20px] shadow-sm transition-all flex items-center gap-3 border border-gray-100 dark:border-gray-700/50 hover:border-green-500/30"
        >
          <div className="bg-green-50 dark:bg-green-900/40 w-10 h-10 rounded-lg flex items-center justify-center group-hover:bg-green-600 transition-colors shrink-0">
            <i className="fas fa-user-graduate text-sm text-green-700 dark:text-green-400 group-hover:text-white"></i>
          </div>
          <div>
            <h2 className="text-sm font-black text-gray-900 dark:text-gray-100 leading-none">শিক্ষার্থী প্যানেল</h2>
            <p className="text-[9px] text-gray-500 dark:text-gray-400 mt-1">ফলাফল ও মার্কশিট</p>
          </div>
        </div>

        {canInstall && onInstallApp && (
          <div 
            onClick={onInstallApp}
            className="group cursor-pointer bg-gradient-to-r from-amber-500 to-amber-600 dark:from-amber-600 dark:to-amber-700 text-white p-3 md:p-4 rounded-[20px] shadow-sm transition-all flex items-center gap-3 active:scale-95 sm:col-span-1 col-span-full"
          >
            <div className="bg-white/20 w-10 h-10 rounded-lg flex items-center justify-center group-hover:bg-white transition-colors shrink-0">
              <i className="fas fa-mobile-screen-button text-sm text-white group-hover:text-amber-600"></i>
            </div>
            <div>
              <h2 className="text-sm font-black text-white leading-none flex items-center gap-1">
                <span>অ্যাপ ইন্সটল</span>
                <span className="text-[8px] bg-white text-amber-600 font-extrabold px-1.5 py-0.2 rounded-full">PWA</span>
              </h2>
              <p className="text-[9px] text-amber-100 mt-1">মোবাইলে সেভ করুন</p>
            </div>
          </div>
        )}
      </div>

      {/* Notice Board - Now positioned directly underneath */}
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-md overflow-hidden">
        <div className="bg-amber-500 px-4 py-2 flex justify-between items-center">
          <h3 className="text-white font-black text-xs flex items-center gap-2">
            <i className="fas fa-bullhorn"></i> নোটিশ বোর্ড
          </h3>
          <span className="text-[9px] text-amber-100 font-bold uppercase">{notices.length}টি নোটিশ</span>
        </div>
        <div className="p-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {notices.length > 0 ? notices.slice(0, 6).map(notice => (
            <div 
              key={notice.id} 
              onClick={() => setSelectedNotice(notice)}
              className="p-2.5 bg-gray-50 dark:bg-gray-700/30 rounded-xl hover:shadow-sm cursor-pointer transition-all active:scale-95 group flex flex-col justify-between"
            >
              <p className="text-[10px] font-bold text-gray-800 dark:text-gray-200 leading-tight line-clamp-2 mb-1">{notice.text}</p>
              <span className="text-[8px] font-black text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 px-1.5 py-0.5 rounded-full self-start">{notice.date}</span>
            </div>
          )) : (
            <div className="col-span-full text-center py-6 opacity-30">
              <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">কোন নোটিশ নেই</p>
            </div>
          )}
        </div>
      </div>

      {/* Trust Badges - Very Small */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { icon: 'fa-shield-halved', text: 'নিরাপদ' },
          { icon: 'fa-bolt-lightning', text: 'দ্রুত' },
          { icon: 'fa-certificate', text: 'অফিসিয়াল' },
          { icon: 'fa-mobile-screen-button', text: 'রেসপন্সিভ' }
        ].map((item, i) => (
          <div key={i} className="bg-white dark:bg-gray-800 p-2 rounded-xl shadow-sm flex flex-col items-center justify-center gap-1 group">
            <i className={`fas ${item.icon} text-indigo-500 text-[10px]`}></i>
            <span className="text-[8px] font-black text-gray-400 uppercase leading-none">{item.text}</span>
          </div>
        ))}
      </div>

      {/* Notice Detail Modal */}
      {selectedNotice && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-indigo-950/80 backdrop-blur-md p-4 animate-fade-in" onClick={() => setSelectedNotice(null)}>
          <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-[28px] shadow-2xl overflow-hidden animate-scale-in" onClick={e => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-4 flex justify-between items-center text-white">
              <div className="flex items-center gap-2">
                <i className="fas fa-bullhorn text-xs"></i>
                <h3 className="font-black text-sm">নোটিশ বিস্তারিত</h3>
              </div>
              <button onClick={() => setSelectedNotice(null)} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/20">
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>
            <div className="p-6">
              <span className="text-[9px] font-black text-amber-600 mb-2 block">{selectedNotice.date}</span>
              <p className="text-gray-800 dark:text-gray-200 text-sm leading-relaxed font-bold whitespace-pre-wrap">
                {selectedNotice.text}
              </p>
              <div className="mt-6 flex justify-end">
                <button onClick={() => setSelectedNotice(null)} className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-black text-xs shadow-lg">বন্ধ করুন</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
