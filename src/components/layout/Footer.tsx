import { useState, useEffect } from "react";
import { db } from "../../lib/firebase";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { motion, AnimatePresence } from "motion/react";
import { 
  Edit2, Save, X, Facebook, Youtube, Phone, Mail, MapPin, 
  Globe, ChevronUp, ChevronDown, Plus, User, Home, 
  MessageCircle, Send, Video, Instagram, Terminal, 
  Zap, ArrowUpRight, LayoutDashboard, Database, ShieldCheck, 
  HelpCircle, Info, BookOpen, Github, Linkedin, Twitter, Slack, 
  Twitch, MessageSquare, AtSign, Flame, Heart, Award
} from "lucide-react";
import { AppAccount } from "../../types";
import { cn } from "../../lib/utils";

interface FooterLink {
  label: string;
  url: string;
}

interface ContactItem {
  type: 'phone' | 'email' | 'address' | 'facebook' | 'youtube' | 'tiktok' | 'globe' | 'zalo' | 'user' | 'instagram' | 'telegram' | 'github' | 'linkedin' | 'twitter' | 'discord' | 'whatsapp' | 'twitch' | 'slack' | 'threads';
  label: string;
  value: string;
}

interface FooterSection {
  title: string;
  links: FooterLink[];
  colSpan?: number;
}

interface FooterData {
  authorName: string;
  brandSubtitle?: string;
  description: string;
  brandColSpan?: number;
  contactColSpan?: number;
  paddingTop?: number;
  paddingBottom?: number;
  baseFontSize?: number;
  contacts: ContactItem[];
  sections: FooterSection[];
  copyright: string;
}

const DEFAULT_FOOTER: FooterData = {
  authorName: "AI ATTENDANCE SYSTEM",
  brandSubtitle: "HỆ THỐNG AI ỔN ĐỊNH",
  description: "Trải nghiệm hệ thống quản lý điểm danh và nhận diện khuôn mặt thông minh tích hợp trí tuệ nhân tạo (AI). Giải pháp số hóa hoàn hảo cho giáo dục hiện đại.",
  brandColSpan: 4,
  contactColSpan: 4,
  paddingTop: 80,
  paddingBottom: 40,
  baseFontSize: 14,
  contacts: [
    { type: 'address', label: "Địa chỉ", value: "Tòa nhà Innovation, Công viên phần mềm Quang Trung, Quận 12, TP.HCM" },
    { type: 'phone', label: "Hotline", value: "084 283 45 85" },
    { type: 'email', label: "Email", value: "nguyenvandung19112010@gmail.com" },
    { type: 'facebook', label: "Facebook", value: "https://facebook.com/dungnv" },
    { type: 'user', label: "Người quản trị", value: "Nguyễn Văn Dũng" }
  ],
  sections: [
    {
      title: "HỆ THỐNG",
      colSpan: 2,
      links: [
        { label: "Bảng điều khiển", url: "page:dashboard" },
        { label: "Nhận diện khuôn mặt", url: "page:scanner" },
        { label: "Cơ sở dữ liệu", url: "page:students" },
      ]
    },
    {
      title: "TÀI NGUYÊN",
      colSpan: 2,
      links: [
        { label: "Lớp học & Sĩ số", url: "page:statistics" },
        { label: "Xếp hạng hạnh kiểm", url: "page:conduct" },
        { label: "Cấu hình hệ thống", url: "page:settings" },
      ]
    }
  ],
  copyright: "2026 © AI ATTENDANCE SYSTEM. POWERED BY NEXT-GEN AI."
};

const CONTACT_ICONS: Record<string, any> = {
  phone: Phone,
  email: Mail,
  address: MapPin,
  facebook: Facebook,
  youtube: Youtube,
  globe: Globe,
  zalo: MessageCircle,
  tiktok: Video,
  user: User,
  instagram: Instagram,
  telegram: Send,
  github: Github,
  linkedin: Linkedin,
  twitter: Twitter,
  discord: MessageSquare,
  whatsapp: MessageCircle,
  twitch: Twitch,
  slack: Slack,
  threads: AtSign
};

const COL_SPAN_MAP: Record<number, string> = {
  1: 'lg:col-span-1',
  2: 'lg:col-span-2',
  3: 'lg:col-span-3',
  4: 'lg:col-span-4',
  5: 'lg:col-span-5',
  6: 'lg:col-span-6',
  7: 'lg:col-span-7',
  8: 'lg:col-span-8',
  9: 'lg:col-span-9',
  10: 'lg:col-span-10',
  11: 'lg:col-span-11',
  12: 'lg:col-span-12',
};

interface FooterProps {
  onNavigate?: (page: any) => void;
  userProfile?: AppAccount | null;
}

export function Footer({ onNavigate, userProfile }: FooterProps) {
  const [data, setData] = useState<FooterData>(DEFAULT_FOOTER);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<FooterData>(DEFAULT_FOOTER);

  const isAdmin = userProfile?.role === 'board' || userProfile?.permissions?.canAccessFooter;

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "siteConfig", "footer"), (docSnap) => {
      if (docSnap.exists()) {
        const remoteData = docSnap.data() as FooterData;
        // Migration/Safety: Ensure contacts array exists
        const sanitizedData = {
          ...DEFAULT_FOOTER,
          ...remoteData,
          contacts: remoteData.contacts || DEFAULT_FOOTER.contacts,
          sections: remoteData.sections || DEFAULT_FOOTER.sections
        };
        setData(sanitizedData);
        setEditData(JSON.parse(JSON.stringify(sanitizedData)));
      } else if (isAdmin) {
        setDoc(doc(db, "siteConfig", "footer"), DEFAULT_FOOTER).catch(err => 
          console.error("Failed to initialize footer data:", err)
        );
      }
    }, (error) => {
      // Quietly ignore initial permission errors
      if (error.code !== 'permission-denied') {
        console.error("Footer snapshot error:", error);
      }
    });
    return () => unsub();
  }, [isAdmin]);

  const handleSave = async () => {
    try {
      await setDoc(doc(db, "siteConfig", "footer"), editData);
      setIsEditing(false);
    } catch (err) {
      console.error("Failed to save footer:", err);
      alert("Lỗi: Không có quyền ghi dữ liệu.");
    }
  };

  const addSection = () => {
    setEditData({
      ...editData,
      sections: [...editData.sections, { title: "MỤC MỚI", colSpan: 2, links: [{ label: "Liên kết mới", url: "#" }] }]
    });
  };

  const removeSection = (idx: number) => {
    const next = [...editData.sections];
    next.splice(idx, 1);
    setEditData({ ...editData, sections: next });
  };

  const addContact = () => {
    setEditData({
      ...editData,
      contacts: [...editData.contacts, { type: 'phone', label: "Mới", value: "" }]
    });
  };

  const removeContact = (idx: number) => {
    const next = [...editData.contacts];
    next.splice(idx, 1);
    setEditData({ ...editData, contacts: next });
  };

  const updateContact = (idx: number, field: keyof ContactItem, val: string) => {
    const next = [...editData.contacts];
    next[idx] = { ...next[idx], [field]: val };
    setEditData({ ...editData, contacts: next });
  };

  const moveContact = (idx: number, dir: 'up' | 'down') => {
    const next = [...editData.contacts];
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= next.length) return;
    [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
    setEditData({ ...editData, contacts: next });
  };

  const moveContactInGroup = (idx: number, dir: 'up' | 'down', groupTypes: string[]) => {
    const next = [...editData.contacts];
    const groupIndices = next.map((c, i) => ({ c, i })).filter(item => groupTypes.includes(item.c.type)).map(item => item.i);
    const position = groupIndices.indexOf(idx);
    if (position === -1) return;
    const targetPosition = dir === 'up' ? position - 1 : position + 1;
    if (targetPosition < 0 || targetPosition >= groupIndices.length) return;
    const targetIdx = groupIndices[targetPosition];
    [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
    setEditData({ ...editData, contacts: next });
  };

  const addLink = (secIdx: number) => {
    const next = [...editData.sections];
    next[secIdx].links.push({ label: "Liên kết mới", url: "#" });
    setEditData({ ...editData, sections: next });
  };

  const removeLink = (secIdx: number, linkIdx: number) => {
    const next = [...editData.sections];
    next[secIdx].links.splice(linkIdx, 1);
    setEditData({ ...editData, sections: next });
  };

  const updateLink = (secIdx: number, linkIdx: number, field: keyof FooterLink, val: string) => {
    const next = [...editData.sections];
    next[secIdx].links[linkIdx][field] = val;
    setEditData({ ...editData, sections: next });
  };

  const updateSectionTitle = (secIdx: number, val: string) => {
    const next = [...editData.sections];
    next[secIdx].title = val;
    setEditData({ ...editData, sections: next });
  };

  const updateSectionSpan = (secIdx: number, val: number) => {
    const next = [...editData.sections];
    next[secIdx].colSpan = val;
    setEditData({ ...editData, sections: next });
  };

  const moveSection = (idx: number, dir: 'up' | 'down') => {
    const next = [...editData.sections];
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= next.length) return;
    [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
    setEditData({ ...editData, sections: next });
  };

  const moveLink = (secIdx: number, linkIdx: number, dir: 'up' | 'down') => {
    const next = [...editData.sections];
    const targetIdx = dir === 'up' ? linkIdx - 1 : dir === 'down' ? linkIdx + 1 : -1;
    if (targetIdx < 0 || targetIdx >= next[secIdx].links.length) return;
    [next[secIdx].links[linkIdx], next[secIdx].links[targetIdx]] = [next[secIdx].links[targetIdx], next[secIdx].links[linkIdx]];
    setEditData({ ...editData, sections: next });
  };

  const updateSetting = (field: keyof FooterData, val: any) => {
    setEditData({ ...editData, [field]: val });
  };

  return (
    <footer 
      className="bg-[#0f172a] text-slate-300 border-t border-slate-800/50 relative overflow-hidden"
      style={{ 
        paddingTop: `${data.paddingTop || 80}px`, 
        paddingBottom: `${data.paddingBottom || 40}px`,
        fontSize: `${data.baseFontSize || 14}px`
      }}
    >
      {/* Decorative Grid */}
      <div className="absolute inset-0 tech-grid opacity-[0.03] pointer-events-none" />
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 lg:gap-16 mb-20 animate-in fade-in slide-in-from-bottom-4 duration-700">
          {/* Column 1: Intro */}
          <div className={COL_SPAN_MAP[data.brandColSpan || 4] || 'lg:col-span-4'}>
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 bg-gradient-to-br from-indigo-600 to-indigo-700 rounded-[1.25rem] shadow-xl shadow-indigo-500/20 flex items-center justify-center rotate-3 hover:rotate-0 transition-transform">
                <Globe className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-black text-white tracking-tighter uppercase leading-none mb-1">
                  {data.authorName}
                </h2>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[9px] font-black text-emerald-500/80 uppercase tracking-widest">{data.brandSubtitle || "Hệ thống AI ổn định"}</span>
                </div>
              </div>
            </div>
            <p className="text-slate-400 leading-relaxed mb-8 font-medium opacity-80 decoration-slate-600/50 underline-offset-4 decoration-dashed" style={{ fontSize: '0.95em' }}>
              {data.description}
            </p>
            <div className="flex flex-wrap gap-3">
              {data.contacts?.filter(c => ['facebook', 'youtube', 'tiktok', 'globe', 'zalo', 'instagram', 'telegram', 'github', 'linkedin', 'twitter', 'discord', 'whatsapp', 'twitch', 'slack', 'threads'].includes(c.type)).map((social, idx) => {
                const Icon = CONTACT_ICONS[social.type] || Globe;
                return (
                   <a 
                    key={idx}
                    href={social.value} 
                    target="_blank" 
                    rel="noreferrer" 
                    title={social.label}
                    className="w-10 h-10 rounded-xl bg-slate-800/50 flex items-center justify-center hover:bg-indigo-600 hover:scale-110 hover:-translate-y-1 transition-all border border-slate-700/50 text-white shadow-lg active:scale-95"
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Dynamic Map Sections */}
          {data.sections.map((section, sidx) => (
            <div key={sidx} className={COL_SPAN_MAP[section.colSpan || 2] || 'lg:col-span-2'}>
              <div className="flex items-center gap-2 mb-8 group">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 group-hover:scale-150 transition-transform" />
                <h3 className="font-black text-white uppercase tracking-[0.2em]" style={{ fontSize: '0.85em' }}>
                  {section.title}
                </h3>
              </div>
              <ul className="space-y-4">
                {section.links.map((link, lidx) => (
                  <li key={lidx}>
                    <button 
                      onClick={() => {
                        if (link.url.startsWith('page:') && onNavigate) {
                          onNavigate(link.url.replace('page:', '') as any);
                        } else if (link.url !== '#' && link.url !== '') {
                          window.open(link.url, '_blank');
                        }
                      }}
                      className="text-slate-400 hover:text-indigo-400 transition-all flex items-center gap-3 group w-full text-left" 
                      style={{ fontSize: '0.92em' }}
                    >
                      <ArrowUpRight className="w-3 h-3 text-slate-600 group-hover:text-indigo-500 opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                      <span className="group-hover:translate-x-1 transition-transform">{link.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Column 4: Contact */}
          <div className={COL_SPAN_MAP[data.contactColSpan || 4] || 'lg:col-span-4'}>
            <div className="flex items-center gap-2 mb-8 group">
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
              <h3 className="font-black text-white uppercase tracking-[0.2em]" style={{ fontSize: '0.85em' }}>
                THÔNG TIN LIÊN HỆ
              </h3>
            </div>
            <div className="space-y-4">
              {data.contacts?.filter(c => ['address', 'phone', 'email', 'user'].includes(c.type)).map((contact, idx) => {
                const Icon = CONTACT_ICONS[contact.type] || Globe;
                return (
                  <div key={idx} className="flex gap-4 p-4 rounded-2xl bg-slate-800/30 border border-slate-700/30 hover:border-indigo-500/40 hover:bg-slate-800/50 transition-all group/contact cursor-default">
                    <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0 group-hover/contact:border-indigo-500/50 group-hover/contact:bg-indigo-600 group-hover/contact:text-white transition-all">
                      <Icon className="w-4 h-4 text-indigo-400 group-hover/contact:text-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">{contact.label || "Liên hệ"}</p>
                      <p className="font-semibold leading-relaxed break-words whitespace-pre-line text-slate-200" style={{ fontSize: '0.92em' }}>{contact.value}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pt-12 border-t border-slate-800/80 flex flex-col sm:flex-row justify-between items-center gap-8 relative animate-in fade-in slide-in-from-bottom-2 duration-1000 delay-300">
          <div className="flex flex-col gap-2 scale-90 origin-left">
            <p className="text-[11px] font-mono text-slate-500 tracking-tighter uppercase font-black">
              {data.copyright}
            </p>
            <div className="flex items-center gap-4 text-[9px] font-bold text-slate-600 uppercase tracking-widest">
              <span className="flex items-center gap-1.5"><Terminal className="w-3 h-3" /> Built with AI</span>
              <span className="w-1 h-1 rounded-full bg-slate-800" />
              <span className="flex items-center gap-1.5"><Zap className="w-3 h-3" /> Ultra Optimized</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 md:gap-8">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => onNavigate && onNavigate('home')}
                className="flex items-center gap-2.5 px-5 py-2.5 rounded-[1.25rem] bg-slate-800/80 border border-slate-700 hover:bg-indigo-600 hover:border-indigo-500 transition-all group/home active:scale-95 shadow-lg"
              >
                <Home className="w-4 h-4 text-slate-400 group-hover:text-white" />
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-300 group-hover:text-white">Trang chủ</span>
              </button>
              <button 
                onClick={() => {
                  const mainElem = document.querySelector('main');
                  if (mainElem) {
                    mainElem.scrollTo({ top: 0, behavior: 'smooth' });
                  } else {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="flex items-center gap-2.5 px-5 py-2.5 rounded-[1.25rem] bg-slate-800/80 border border-slate-700 hover:bg-slate-700 hover:border-slate-600 transition-all group/top active:scale-95 shadow-lg"
              >
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-300 group-hover:text-white">Lên đầu</span>
                <ChevronUp className="w-4 h-4 text-slate-400 group-hover:text-white group-hover:-translate-y-1 transition-transform" />
              </button>
            </div>
            
            <div className="h-6 w-px bg-slate-800 hidden lg:block" />
            
            <div className="flex items-center gap-4 opacity-50 hover:opacity-100 transition-opacity">
              <img src="https://img.vietjack.com/logo-gplay.png" alt="Google Play" className="h-8 grayscale hover:grayscale-0 transition-all cursor-pointer hover:scale-110" />
              <img src="https://img.vietjack.com/logo-appstore.png" alt="App Store" className="h-8 grayscale hover:grayscale-0 transition-all cursor-pointer hover:scale-110" />
            </div>
          </div>

          {isAdmin && (
            <div className="fixed sm:static bottom-24 right-6 sm:bottom-auto sm:right-auto z-40">
              <button 
                onClick={() => setIsEditing(true)}
                className="w-14 h-14 bg-indigo-600 text-white rounded-[1.5rem] shadow-[0_20px_50px_rgba(79,70,229,0.4)] flex items-center justify-center hover:bg-indigo-500 hover:scale-110 hover:-rotate-12 transition-all group relative active:scale-90"
              >
                <Edit2 className="w-6 h-6" />
                <div className="absolute right-full mr-4 bg-slate-900 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all pointer-events-none border border-slate-700 shadow-2xl translate-x-4 group-hover:translate-x-0">
                  <span className="text-indigo-400">QUẢN TRỊ</span> FOOTER
                </div>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Editor Modal */}
      <AnimatePresence>
        {isEditing && (
          <div className="fixed inset-0 z-[9999] md:left-64 flex items-center justify-center p-4 md:p-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditing(false)}
              className="absolute inset-0 bg-slate-950/90 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="relative w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-[2.5rem] shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col max-h-[95vh]"
            >
              {/* Header */}
              <div className="p-6 md:p-8 border-b border-slate-800 flex justify-between items-center shrink-0 bg-slate-900/50 backdrop-blur-md sticky top-0 z-10">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-600/20">
                    <Edit2 className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl md:text-2xl font-black text-white uppercase tracking-tighter">Cấu hình Footer</h2>
                    <p className="text-[10px] text-slate-500 font-mono hidden sm:block uppercase tracking-widest">Tùy chỉnh thông tin liên hệ và liên kết</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={handleSave}
                    className="hidden sm:flex bg-indigo-600 hover:bg-indigo-500 text-white font-black px-6 py-2.5 rounded-xl items-center gap-2 transition-all shadow-lg shadow-indigo-600/20 text-xs"
                  >
                    <Save className="w-4 h-4" />
                    LƯU NHANH
                  </button>
                  <button onClick={() => setIsEditing(false)} className="p-3 hover:bg-slate-800 rounded-2xl transition-colors">
                    <X className="w-6 h-6 text-slate-500" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="p-6 md:p-10 overflow-y-auto space-y-12 custom-scrollbar flex-1 bg-slate-950/20">
                {/* General Info */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div className="flex items-center gap-2 mb-2">
                       <div className="w-1.5 h-4 bg-indigo-500 rounded-full" />
                       <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">THÔNG TIN CHUNG</h4>
                    </div>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block uppercase">Căn lề trên ({editData.paddingTop}px)</label>
                          <input 
                            type="range"
                            min="20"
                            max="200"
                            value={editData.paddingTop || 80}
                            onChange={(e) => updateSetting('paddingTop', parseInt(e.target.value))}
                            className="w-full accent-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block uppercase">Căn lề dưới ({editData.paddingBottom}px)</label>
                          <input 
                            type="range"
                            min="20"
                            max="200"
                            value={editData.paddingBottom || 40}
                            onChange={(e) => updateSetting('paddingBottom', parseInt(e.target.value))}
                            className="w-full accent-indigo-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block uppercase">Kích thước chữ ({editData.baseFontSize}px)</label>
                        <input 
                          type="range"
                          min="10"
                          max="20"
                          value={editData.baseFontSize || 14}
                          onChange={(e) => updateSetting('baseFontSize', parseInt(e.target.value))}
                          className="w-full accent-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block uppercase text-justify">Độ rộng cột thương hiệu (1-12)</label>
                        <input 
                          type="range"
                          min="1"
                          max="12"
                          value={editData.brandColSpan || 4}
                          onChange={(e) => setEditData({...editData, brandColSpan: parseInt(e.target.value)})}
                          className="w-full accent-indigo-500"
                        />
                        <div className="flex justify-between text-[10px] text-slate-600 font-mono mt-1">
                          <span>1</span>
                          <span className="text-indigo-400 font-bold">{editData.brandColSpan || 4}</span>
                          <span>12</span>
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block uppercase">Tên thương hiệu</label>
                        <input 
                          placeholder="Tên tác giả / Thương hiệu (v.v. AI ATTENDANCE SYSTEM)"
                          value={editData.authorName}
                          onChange={(e) => setEditData({...editData, authorName: e.target.value})}
                          className="w-full bg-slate-800 border border-slate-700/50 rounded-2xl px-4 py-3.5 text-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block uppercase">Phụ đề thương hiệu (Ảnh 3)</label>
                        <input 
                          placeholder="Phụ đề thương hiệu (v.v. HỆ THỐNG AI ỔN ĐỊNH)"
                          value={editData.brandSubtitle || ""}
                          onChange={(e) => setEditData({...editData, brandSubtitle: e.target.value})}
                          className="w-full bg-slate-800 border border-slate-700/50 rounded-2xl px-4 py-3.5 text-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block uppercase">Mô tả hệ thống</label>
                        <textarea 
                          placeholder="Mô tả hệ thống"
                          value={editData.description}
                          onChange={(e) => setEditData({...editData, description: e.target.value})}
                          className="w-full bg-slate-800 border border-slate-700/50 rounded-2xl px-4 py-3.5 text-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all resize-none"
                          rows={3}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="flex items-center justify-between gap-2 mb-2">
                       <div className="flex items-center gap-2">
                        <div className="w-1.5 h-4 bg-indigo-500 rounded-full" />
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">THÔNG TIN LIÊN HỆ (CỘT PHẢI)</h4>
                       </div>
                       <div className="flex items-center gap-4">
                         <div className="flex items-center gap-2">
                            <span className="text-[9px] font-bold text-slate-500 uppercase">Độ rộng:</span>
                            <input 
                              type="number"
                              min="1"
                              max="12"
                              value={editData.contactColSpan || 4}
                              onChange={(e) => setEditData({...editData, contactColSpan: parseInt(e.target.value)})}
                              className="w-12 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[10px] text-white outline-none"
                            />
                         </div>
                         <button 
                           onClick={addContact}
                           className="text-[10px] font-black bg-indigo-600/20 text-indigo-400 px-3 py-1.5 rounded-lg border border-indigo-500/30 hover:bg-indigo-600/30 transition-all"
                         >
                           + THÊM LIÊN HỆ
                         </button>
                       </div>
                    </div>
                    <div className="space-y-3">
                      {editData.contacts?.map((contact, cidx) => {
                        const isRightColumn = ['address', 'phone', 'email', 'user'].includes(contact.type);
                        if (!isRightColumn) return null;
                        return (
                          <div key={cidx} className="flex gap-2 items-center bg-slate-800/50 p-3 rounded-2xl border border-slate-700/50 group/item">
                          <div className="flex flex-col gap-1 shrink-0 opacity-20 group-hover/item:opacity-100 transition-opacity">
                            <button onClick={() => moveContactInGroup(cidx, 'up', ['address', 'phone', 'email', 'user'])} className="hover:text-indigo-400"><ChevronUp className="w-4 h-4" /></button>
                            <button onClick={() => moveContactInGroup(cidx, 'down', ['address', 'phone', 'email', 'user'])} className="hover:text-indigo-400"><ChevronDown className="w-4 h-4" /></button>
                          </div>
                          <select 
                            value={contact.type}
                            onChange={(e) => updateContact(cidx, 'type', e.target.value as any)}
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[10px] text-indigo-400 font-bold outline-none"
                          >
                            <option value="user">Tên (Chữ)</option>
                            <option value="phone">Hotline/SĐT</option>
                            <option value="email">Email</option>
                            <option value="address">Địa chỉ/Bản đồ</option>
                          </select>
                          <input 
                            placeholder="Nhãn (v.v Hotline)"
                            value={contact.label}
                            onChange={(e) => updateContact(cidx, 'label', e.target.value)}
                            className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white outline-none"
                          />
                          <textarea 
                            placeholder="Giá trị (v.v 084...)"
                            value={contact.value}
                            onChange={(e) => updateContact(cidx, 'value', e.target.value)}
                            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white outline-none resize-none min-h-[38px] custom-scrollbar"
                            rows={1}
                            onInput={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              target.style.height = 'auto';
                              target.style.height = target.scrollHeight + 'px';
                            }}
                          />
                          <button 
                            onClick={() => removeContact(cidx)}
                            className="p-1 px-2 text-red-500 hover:bg-red-500/10 rounded-lg"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                    </div>
                  </div>

                  {/* Part B: NÚT MẠNG XÃ HỘI & LIÊN KẾT LIÊN QUAN */}
                  <div className="space-y-4 pt-6 border-t border-slate-800/85">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-4 bg-pink-500 rounded-full" />
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">NÚT LIÊN KẾT & MẠNG XÃ HỘI (ẢNH 2)</h4>
                      </div>
                      <button 
                        onClick={() => {
                          setEditData({
                            ...editData,
                            contacts: [...editData.contacts, { type: 'facebook', label: "Facebook", value: "https://" }]
                          });
                        }}
                        className="text-[10px] font-black bg-pink-600/20 text-pink-400 px-3 py-1.5 rounded-lg border border-pink-500/30 hover:bg-pink-600/30 transition-all uppercase"
                      >
                        + THÊM NÚT MXH / LIÊN KẾT
                      </button>
                    </div>

                    <div className="space-y-3">
                      {editData.contacts?.map((contact, cidx) => {
                        const isSocialGroup = !['address', 'phone', 'email', 'user'].includes(contact.type);
                        if (!isSocialGroup) return null;
                        const socialTypes = ['facebook', 'youtube', 'tiktok', 'globe', 'zalo', 'instagram', 'telegram', 'github', 'linkedin', 'twitter', 'discord', 'whatsapp', 'twitch', 'slack', 'threads'];
                        return (
                          <div key={cidx} className="flex gap-2 items-center bg-slate-800/50 p-3 rounded-2xl border border-slate-700/50 group/item">
                            <div className="flex flex-col gap-1 shrink-0 opacity-20 group-hover/item:opacity-100 transition-opacity">
                              <button 
                                onClick={() => moveContactInGroup(cidx, 'up', socialTypes)} 
                                className="hover:text-indigo-400"
                              >
                                <ChevronUp className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={() => moveContactInGroup(cidx, 'down', socialTypes)} 
                                className="hover:text-indigo-400"
                              >
                                <ChevronDown className="w-4 h-4" />
                              </button>
                            </div>
                            <select 
                              value={contact.type}
                              onChange={(e) => updateContact(cidx, 'type', e.target.value as any)}
                              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[10px] text-pink-400 font-bold outline-none font-mono"
                            >
                              <option value="facebook">Facebook</option>
                              <option value="youtube">Youtube</option>
                              <option value="instagram">Instagram</option>
                              <option value="tiktok">TikTok</option>
                              <option value="zalo">Zalo</option>
                              <option value="telegram">Telegram</option>
                              <option value="globe">Trang web</option>
                              <option value="github">GitHub</option>
                              <option value="linkedin">LinkedIn</option>
                              <option value="twitter">Twitter / X</option>
                              <option value="discord">Discord</option>
                              <option value="whatsapp">WhatsApp</option>
                              <option value="twitch">Twitch</option>
                              <option value="slack">Slack</option>
                              <option value="threads">Threads</option>
                            </select>
                            <input 
                              placeholder="Nhãn nút"
                              value={contact.label}
                              onChange={(e) => updateContact(cidx, 'label', e.target.value)}
                              className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white outline-none"
                            />
                            <input 
                              placeholder="Đường dẫn liên kết (https://...)"
                              value={contact.value}
                              onChange={(e) => updateContact(cidx, 'value', e.target.value)}
                              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
                            />
                            <button 
                              onClick={() => removeContact(cidx)}
                              className="p-1 px-2 text-red-500 hover:bg-red-500/10 rounded-lg"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Sections Editor */}
                <div className="space-y-6">
                  <div className="flex justify-between items-center bg-slate-800/20 p-4 rounded-2xl border border-slate-800">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-4 bg-indigo-500 rounded-full" />
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">DANH MỤC LIÊN KẾT</h4>
                    </div>
                    <button 
                      onClick={addSection}
                      className="text-[10px] font-black bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      THÊM CỘT MỚI
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    {editData.sections.map((sec, sidx) => (
                      <div key={sidx} className="p-8 bg-slate-800/40 border border-slate-700/50 rounded-[2rem] relative group/sec hover:border-indigo-500/30 transition-all">
                        <div className="absolute -top-3 right-6 flex gap-2 opacity-0 group-hover/sec:opacity-100 transition-all scale-90 group-hover/sec:scale-100">
                          <button 
                            onClick={() => moveSection(sidx, 'up')}
                            disabled={sidx === 0}
                            className="w-9 h-9 bg-slate-900 border border-slate-700 hover:border-indigo-500 text-indigo-400 rounded-xl flex items-center justify-center disabled:opacity-20 transition-colors"
                          >
                            <ChevronUp className="w-5 h-5" />
                          </button>
                          <button 
                            onClick={() => moveSection(sidx, 'down')}
                            disabled={sidx === editData.sections.length - 1}
                            className="w-9 h-9 bg-slate-900 border border-slate-700 hover:border-indigo-500 text-indigo-400 rounded-xl flex items-center justify-center disabled:opacity-20 transition-colors"
                          >
                            <ChevronDown className="w-5 h-5" />
                          </button>
                          <button 
                            onClick={() => removeSection(sidx)}
                            className="w-9 h-9 bg-red-600/10 border border-red-500/30 hover:bg-red-600 text-red-500 hover:text-white rounded-xl flex items-center justify-center transition-all"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        
                        <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 ml-1 mb-2 block uppercase">Tiêu đề cột</label>
                            <input 
                              value={sec.title}
                              onChange={(e) => updateSectionTitle(sidx, e.target.value)}
                              className="w-full bg-slate-900/50 text-base font-black text-white uppercase tracking-widest border border-slate-700 focus:border-indigo-500 outline-none px-4 py-3 rounded-xl transition-all"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 ml-1 mb-2 block uppercase">Độ rộng cột ({sec.colSpan || 2}/12)</label>
                            <input 
                              type="range"
                              min="1"
                              max="12"
                              value={sec.colSpan || 2}
                              onChange={(e) => updateSectionSpan(sidx, parseInt(e.target.value))}
                              className="w-full accent-indigo-500 mt-2"
                            />
                          </div>
                        </div>

                        <div className="space-y-4">
                          <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block uppercase">Danh sách liên kết</label>
                          {sec.links.map((link, lidx) => (
                            <div key={lidx} className="flex gap-2 items-center group/link bg-slate-900/30 p-2 rounded-xl border border-transparent hover:border-slate-700 transition-all">
                              <div className="flex flex-col gap-1 shrink-0 opacity-20 group-hover/link:opacity-100 transition-all">
                                <button onClick={() => moveLink(sidx, lidx, 'up')} disabled={lidx === 0} className="text-slate-500 hover:text-indigo-400 disabled:opacity-0 transition-all">
                                  <ChevronUp className="w-4 h-4" />
                                </button>
                                <button onClick={() => moveLink(sidx, lidx, 'down')} disabled={lidx === sec.links.length - 1} className="text-slate-500 hover:text-indigo-400 disabled:opacity-0 transition-all">
                                  <ChevronDown className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="flex-1 grid grid-cols-2 gap-2">
                                <input 
                                  value={link.label}
                                  onChange={(e) => updateLink(sidx, lidx, "label", e.target.value)}
                                  className="w-full bg-slate-800 border border-slate-700/50 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                                  placeholder="Nhãn"
                                />
                                <input 
                                  value={link.url}
                                  onChange={(e) => updateLink(sidx, lidx, "url", e.target.value)}
                                  className="w-full bg-slate-800 border border-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-400 focus:border-indigo-500 outline-none"
                                  placeholder="URL / #"
                                />
                              </div>
                              <button 
                                onClick={() => removeLink(sidx, lidx)}
                                className="w-8 h-8 flex items-center justify-center text-red-400 hover:bg-red-500/10 rounded-lg opacity-0 group-hover/link:opacity-100 transition-all shrink-0"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                          <button 
                            onClick={() => addLink(sidx)}
                            className="w-full py-3 border border-dashed border-slate-700 rounded-xl text-[10px] font-black text-slate-500 hover:border-indigo-500/50 hover:text-indigo-400 hover:bg-indigo-500/5 transition-all mt-4 uppercase tracking-widest"
                          >
                            + THÊM DÒNG MỚI
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-8 border-t border-slate-800 bg-slate-900/50 flex gap-4 shrink-0">
                <button 
                  onClick={handleSave}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-600/20"
                >
                  <Save className="w-5 h-5" />
                  XÁC NHẬN LƯU
                </button>
                <button 
                  onClick={() => setIsEditing(false)}
                  className="px-8 bg-slate-800 text-slate-400 font-black py-4 rounded-2xl hover:text-white transition-all"
                >
                  HỦY
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </footer>
  );
}
