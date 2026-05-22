import React, { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { isUserAdmin } from '../../constants/admins';
import { collection, getDocs, doc, updateDoc, onSnapshot, addDoc, deleteDoc, setDoc } from 'firebase/firestore';
import { ALL_RULES as STATIC_RULES } from '../../constants/conductRules';
import { ConductRule } from '../../types';
import { cn, removeAccents } from '../../lib/utils';
import { Search, Plus, Minus, Info, BookOpen, Edit2, Check, X, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function RuleList() {
  const [rules, setRules] = useState<ConductRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'all' | 'bonus' | 'penalty'>('all');
  const [editingRule, setEditingRule] = useState<ConductRule | null>(null);
  const [editValues, setEditValues] = useState({ content: '', points: 0 });
  const [isAddingMode, setIsAddingMode] = useState(false);
  const [newRule, setNewRule] = useState({
    id: '',
    category: '',
    content: '',
    points: 0,
    type: 'penalty' as 'bonus' | 'penalty'
  });

  const isAdmin = isUserAdmin(auth.currentUser?.email);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'rules'), (snap) => {
      if (snap.empty) {
        setRules(STATIC_RULES);
      } else {
        const fetchedRules = snap.docs.map(doc => ({
          ...doc.data(),
          id: doc.id
        } as ConductRule));
        fetchedRules.sort((a, b) => {
          const aPrefix = a.id.charAt(0);
          const bPrefix = b.id.charAt(0);
          if (aPrefix !== bPrefix) return aPrefix.localeCompare(bPrefix);
          const aNum = parseInt(a.id.slice(1)) || 0;
          const bNum = parseInt(b.id.slice(1)) || 0;
          return aNum - bNum;
        });
        setRules(fetchedRules);
      }
      setLoading(false);
    }, (err) => {
      console.error("Rules sub failed:", err);
      setRules(STATIC_RULES);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const handleEdit = (rule: ConductRule) => {
    setEditingRule(rule);
    setEditValues({ content: rule.content, points: rule.points });
  };

  const saveEdit = async () => {
    if (!editingRule) return;
    try {
      await updateDoc(doc(db, 'rules', editingRule.id), {
        content: editValues.content,
        points: Number(editValues.points)
      });
      setEditingRule(null);
    } catch (err) {
      try { handleFirestoreError(err, OperationType.UPDATE, `rules/${editingRule.id}`); } catch (e) { console.error(e); }
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa nội quy này?')) return;
    try {
      await deleteDoc(doc(db, 'rules', id));
    } catch (err) {
      try { handleFirestoreError(err, OperationType.DELETE, `rules/${id}`); } catch(e) { console.error(e); }
    }
  };

  const handleAddRule = async () => {
    if (!newRule.id || !newRule.content || !newRule.category) {
      alert('Vui lòng điền đầy đủ thông tin nội quy mới');
      return;
    }
    try {
      await setDoc(doc(db, 'rules', newRule.id), {
        ...newRule,
        points: Number(newRule.points)
      });
      setIsAddingMode(false);
      setNewRule({ id: '', category: '', content: '', points: 0, type: 'penalty' });
    } catch (err) {
      try { handleFirestoreError(err, OperationType.WRITE, `rules/${newRule.id}`); } catch (e) { console.error(e); }
    }
  };

  const filteredRules = React.useMemo(() => {
    const search = removeAccents(searchTerm);
    return rules.filter(rule => {
      const matchesSearch = removeAccents(rule.content).includes(search) || 
                           removeAccents(rule.category).includes(search) ||
                           rule.id.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFilter = filter === 'all' || rule.type === filter;
      return matchesSearch && matchesFilter;
    });
  }, [rules, searchTerm, filter]);

  const categories = React.useMemo(() => {
    return Array.from(new Set(rules.map(r => r.category)));
  }, [rules]);

  const categoryThemes = [
    { bg: 'bg-indigo-600', light: 'bg-indigo-50', text: 'text-indigo-600', border: 'border-indigo-100' },
    { bg: 'bg-cyan-500', light: 'bg-cyan-50', text: 'text-cyan-600', border: 'border-cyan-100' },
    { bg: 'bg-violet-600', light: 'bg-violet-50', text: 'text-violet-600', border: 'border-violet-100' },
    { bg: 'bg-emerald-500', light: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-emerald-100' },
    { bg: 'bg-amber-500', light: 'bg-amber-50', text: 'text-amber-600', border: 'border-amber-100' },
    { bg: 'bg-rose-500', light: 'bg-rose-50', text: 'text-rose-600', border: 'border-rose-100' },
  ];

  if (loading) {
    return (
      <div className="py-20 text-center animate-pulse">
        <BookOpen className="w-12 h-12 text-indigo-200 mx-auto mb-4" />
        <p className="text-indigo-300 font-black uppercase tracking-widest text-xs">Đang tải nội quy...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm flex flex-col lg:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="bg-indigo-600 p-3 rounded-2xl text-white">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">Sổ tay Nội quy</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Tra cứu quy định & điểm số</p>
          </div>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
          <div className="relative group w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input 
              type="text"
              placeholder="Tìm kiếm..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold focus:border-indigo-500 focus:bg-white outline-none transition-all shadow-sm"
            />
          </div>

          <div className="flex bg-slate-100 p-1 rounded-xl">
            {(['all', 'bonus', 'penalty'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${
                  filter === f 
                  ? 'bg-white text-indigo-600 shadow-sm' 
                  : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {f === 'all' ? 'Tất cả' : f === 'bonus' ? 'Cộng' : 'Trừ'}
              </button>
            ))}
          </div>

          {isAdmin && (
            <button 
              onClick={() => setIsAddingMode(true)}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-md transition-all active:scale-95 flex items-center gap-2"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm mới
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isAddingMode && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="p-6 bg-white border border-emerald-200 rounded-[2rem] shadow-lg space-y-4 mb-6">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Nội quy mới</h3>
                <button onClick={() => setIsAddingMode(false)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input 
                  value={newRule.id}
                  onChange={e => setNewRule({...newRule, id: e.target.value.toUpperCase()})}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold outline-none focus:border-indigo-400"
                  placeholder="Mã (ID)"
                />
                <input 
                  value={newRule.category}
                  onChange={e => setNewRule({...newRule, category: e.target.value})}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold outline-none focus:border-indigo-400"
                  placeholder="Danh mục"
                />
                <select 
                  value={newRule.type}
                  onChange={e => setNewRule({...newRule, type: e.target.value as any})}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold outline-none focus:border-indigo-400"
                >
                  <option value="penalty">Điểm Trừ</option>
                  <option value="bonus">Điểm Cộng</option>
                </select>
                <input 
                  type="number"
                  value={newRule.points}
                  onChange={e => setNewRule({...newRule, points: parseInt(e.target.value) || 0})}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold outline-none focus:border-indigo-400"
                  placeholder="Điểm"
                />
              </div>
              <textarea 
                value={newRule.content}
                onChange={e => setNewRule({...newRule, content: e.target.value})}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold outline-none focus:border-indigo-400 resize-none"
                rows={2}
                placeholder="Nội dung chi tiết..."
              />
              <button 
                onClick={handleAddRule}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-3 rounded-xl text-[10px] uppercase tracking-widest transition-all shadow-sm"
              >
                Xác nhận lưu
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-8">
        {categories.map((cat, catIdx) => {
          const catRules = filteredRules.filter(r => r.category === cat);
          if (catRules.length === 0) return null;
          
          const theme = categoryThemes[catIdx % categoryThemes.length];
          
          return (
            <div key={cat} className="space-y-3">
              <div className="flex items-center gap-3 px-2">
                <div className={`w-1 h-5 rounded-full ${theme.bg}`} />
                <h3 className={`text-[11px] font-black uppercase tracking-[0.2em] ${theme.text}`}>
                  {cat}
                </h3>
              </div>
              
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-slate-50 border-b border-slate-100 hidden md:grid">
                  <div className="col-span-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">ID</div>
                  <div className="col-span-8 text-[9px] font-black text-slate-400 uppercase tracking-widest">Nội dung</div>
                  <div className="col-span-2 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Điểm</div>
                  <div className="col-span-1 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">#</div>
                </div>
                
                <div className="divide-y divide-slate-100">
                  {catRules.map((rule) => (
                    <div 
                      key={rule.id}
                      className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 px-4 py-4 md:py-3 hover:bg-slate-50 transition-colors group items-center"
                    >
                      <div className="col-span-1 flex md:block justify-between items-center">
                        <span className="text-[10px] font-black text-indigo-400 md:text-slate-400 font-mono tracking-tighter">{rule.id}</span>
                        <div className="md:hidden">
                          <div className={cn("px-2 py-0.5 rounded-full text-[9px] font-black",
                            rule.type === 'bonus' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                          )}>
                            {rule.type === 'bonus' ? '+' : '-'}{rule.points}
                          </div>
                        </div>
                      </div>
                      
                      <div className="col-span-1 md:col-span-8">
                        {editingRule?.id === rule.id ? (
                          <div className="space-y-2">
                            <textarea 
                              value={editValues.content}
                              onChange={(e) => setEditValues({ ...editValues, content: e.target.value })}
                              className="w-full bg-white border border-indigo-200 rounded-lg p-2 text-xs font-bold focus:border-indigo-400 outline-none resize-none shadow-sm"
                              rows={2}
                            />
                            <div className="flex items-center gap-2">
                              <input 
                                type="number"
                                value={editValues.points}
                                onChange={(e) => setEditValues({ ...editValues, points: parseInt(e.target.value) || 0 })}
                                className="w-16 bg-white border border-indigo-200 rounded-lg p-2 text-xs font-bold focus:border-indigo-400 outline-none shadow-sm"
                              />
                              <button onClick={saveEdit} className="p-1.5 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-all"><Check className="w-3.5 h-3.5" /></button>
                              <button onClick={() => setEditingRule(null)} className="p-1.5 bg-slate-200 text-slate-500 rounded-lg hover:bg-slate-300 transition-all"><X className="w-3.5 h-3.5" /></button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs font-bold text-slate-700 leading-relaxed break-words">
                            {rule.content}
                          </p>
                        )}
                      </div>
                      
                      <div className="col-span-2 hidden md:flex justify-center">
                         <div className={cn("px-3 py-1 rounded-full text-[10px] font-black shadow-sm",
                            rule.type === 'bonus' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                          )}>
                            {rule.type === 'bonus' ? '+' : '-'}{rule.points}
                          </div>
                      </div>
                      
                      <div className="col-span-1 flex justify-end items-center gap-2">
                        {isAdmin && editingRule?.id !== rule.id && (
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                            <button 
                              onClick={() => handleEdit(rule)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-lg transition-all"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => handleDelete(rule.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredRules.length === 0 && (
        <div className="py-20 text-center">
          <Info className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-300 font-bold italic">Không tìm thấy nội quy phù hợp</p>
        </div>
      )}
    </div>
  );
}
