import { useState } from "react";
import { PLUCard } from "../components/PLUCard";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../lib/auth";
import { 
  User, Shield, Bell, Moon, Globe, LogOut, ChevronRight, 
  HelpCircle, FileText, Smartphone, Check, X, ChevronDown, ChevronUp,
  Database, Download, Camera, MapPin, Trash2, Info, Lock, Eye
} from "lucide-react";

// Reusable Toggle Switch Component
function Toggle({ isOn, onToggle }: { isOn: boolean, onToggle: () => void }) {
  return (
    <button 
      onClick={onToggle}
      className={`w-12 h-6 rounded-full transition-colors relative flex items-center ${isOn ? 'bg-green-500' : 'bg-gray-300'}`}
    >
      <div className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${isOn ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const logout = useAuth((state: any) => state.logout);
  const user = useAuth((state: any) => state.member);
  
  // State
  const [darkMode, setDarkMode] = useState(false);
  const [pushNotifs, setPushNotifs] = useState(true);
  const [locationPerm, setLocationPerm] = useState(true);
  const [cameraPerm, setCameraPerm] = useState(false);
  const [modalOpen, setModalOpen] = useState<string | null>(null);
  const [language, setLanguage] = useState("English");
  const [openSection, setOpenSection] = useState<string | null>(null);

  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
    if (newMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const handleDeleteAccount = () => {
    if (window.confirm("Are you absolutely sure you want to delete your PLU account? This action is permanent and cannot be undone.")) {
      alert("Account deletion request submitted to admin.");
      logout();
      navigate("/");
    }
  };

  const clearCache = () => {
    alert("App cache cleared successfully. (14.2 MB freed)");
  };

  const Modal = ({ title, children, onClose }: { title: string, children: React.ReactNode, onClose: () => void }) => (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex justify-between items-center p-4 border-b border-gray-200">
          <h3 className="font-bold text-gray-900">{title}</h3>
          <button onClick={onClose} className="p-1 text-gray-500 hover:text-gray-900"><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );

  return (
    <PageHeader title="Settings" description="Manage your account and preferences">
      <div className="w-full max-w-md mx-auto px-4 pt-4 pb-32 animate-page-in bg-gray-50 min-h-screen">
        
        {/* Profile Card */}
        <div className="mb-6 space-y-2">
          <PLUCard member={user} variant="standard" />
          <div className="flex justify-end gap-2 print:hidden">
            <button onClick={() => window.print()} className="px-3 py-1.5 bg-white border border-gray-200 text-gray-800 font-bold text-xs rounded-lg hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow">Download / Print card</button>
            <button onClick={() => setModalOpen("personal")} className="px-3 py-1.5 bg-yellow-50 text-yellow-800 font-bold text-xs rounded-lg hover:bg-yellow-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow">Edit</button>
          </div>
        </div>

        {/* Account Section */}
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-2">Account</h3>
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-6 shadow-sm">
          <button onClick={() => setModalOpen("personal")} className="flex items-center justify-between w-full p-4 border-b border-gray-100 hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><User size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Personal Information</span>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>
          <button onClick={() => setModalOpen("security")} className="flex items-center justify-between w-full p-4 hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-50 text-green-600 rounded-lg"><Shield size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Security & Privacy</span>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>
        </div>

        {/* Preferences Section */}
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-2">Preferences</h3>
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-6 shadow-sm">
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-50 text-orange-600 rounded-lg"><Bell size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Push Notifications</span>
            </div>
            <Toggle isOn={pushNotifs} onToggle={() => setPushNotifs(!pushNotifs)} />
          </div>
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Moon size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Dark Mode</span>
            </div>
            <Toggle isOn={darkMode} onToggle={toggleDarkMode} />
          </div>
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-teal-50 text-teal-600 rounded-lg"><Globe size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Language</span>
            </div>
            <select aria-label="Language" value={language} onChange={(e) => setLanguage(e.target.value)} className="p-2 rounded-lg border border-gray-200 bg-gray-50 text-gray-900 text-sm">
              <option>English</option>
              <option>Luganda</option>
              <option>Swahili</option>
            </select>
          </div>
        </div>

        {/* App Permissions */}
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-2">App Permissions</h3>
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-6 shadow-sm">
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-pink-50 text-pink-600 rounded-lg"><Camera size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Camera Access</span>
            </div>
            <Toggle isOn={cameraPerm} onToggle={() => setCameraPerm(!cameraPerm)} />
          </div>
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-cyan-50 text-cyan-600 rounded-lg"><MapPin size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Location Services</span>
            </div>
            <Toggle isOn={locationPerm} onToggle={() => setLocationPerm(!locationPerm)} />
          </div>
        </div>

        {/* Data & Storage */}
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-2">Data & Storage</h3>
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-6 shadow-sm">
          <button onClick={clearCache} className="flex items-center justify-between w-full p-4 border-b border-gray-100 hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-50 text-purple-600 rounded-lg"><Database size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Clear Cache</span>
            </div>
            <span className="text-xs text-gray-500">14.2 MB</span>
          </button>
          <button onClick={() => alert("Downloading your data...")} className="flex items-center justify-between w-full p-4 hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Download size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Download My Data</span>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>
        </div>

        {/* Legal & About */}
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-2">Legal & About</h3>
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-6 shadow-sm">
          <button onClick={() => alert("Terms of Service opened")} className="flex items-center justify-between w-full p-4 border-b border-gray-100 hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 text-gray-600 rounded-lg"><FileText size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Terms of Service</span>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>
          <button onClick={() => alert("Privacy Policy opened")} className="flex items-center justify-between w-full p-4 border-b border-gray-100 hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 text-gray-600 rounded-lg"><Eye size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">Privacy Policy</span>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>
          <button onClick={() => alert("PLU Mobi v3.0.0")} className="flex items-center justify-between w-full p-4 hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 text-gray-600 rounded-lg"><Info size={18} /></div>
              <span className="text-sm font-semibold text-gray-900">About PLU Mobi</span>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>
        </div>

        {/* Danger Zone */}
        <h3 className="text-xs font-bold text-red-600 uppercase tracking-wider mb-2 px-2">Danger Zone</h3>
        <div className="bg-red-50 rounded-2xl border border-red-200 overflow-hidden mb-6 shadow-sm">
          <button onClick={handleDeleteAccount} className="flex items-center justify-between w-full p-4 hover:bg-red-100">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-200 text-red-700 rounded-lg"><Trash2 size={18} /></div>
              <span className="text-sm font-bold text-red-700">Delete Account</span>
            </div>
            <ChevronRight size={18} className="text-red-700" />
          </button>
        </div>

        {/* Logout Button */}
        <button 
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 w-full p-4 bg-white text-red-600 font-bold text-sm rounded-2xl border border-red-200 shadow-sm hover:bg-red-50 mb-8"
        >
          <LogOut size={18} /> Sign Out
        </button>
      </div>

      {/* Modals */}
      {modalOpen === "personal" && (
        <Modal title="Personal Information" onClose={() => setModalOpen(null)}>
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-xs font-bold text-gray-700">FULL NAME</label>
              <input aria-label="Full name" type="text" defaultValue={user?.name || "PLU Member"} className="w-full mt-1 p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-yellow-400" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-700">PHONE NUMBER</label>
              <input aria-label="Phone number" type="text" defaultValue={user?.phone || "+256 700 000 000"} className="w-full mt-1 p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-yellow-400" />
            </div>
            <button onClick={() => setModalOpen(null)} className="w-full py-3 bg-yellow-400 text-black font-bold rounded-lg mt-2">Save Changes</button>
          </div>
        </Modal>
      )}

      {modalOpen === "security" && (
        <Modal title="Security Settings" onClose={() => setModalOpen(null)}>
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-xs font-bold text-gray-700">CURRENT 6-DIGIT PIN</label>
              <input aria-label="Current 6-digit PIN" type="password" maxLength={6} className="w-full mt-1 p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-700">NEW 6-DIGIT PIN</label>
              <input aria-label="New 6-digit PIN" type="password" maxLength={6} className="w-full mt-1 p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-400" />
            </div>
            <button onClick={() => setModalOpen(null)} className="w-full py-3 bg-green-600 text-white font-bold rounded-lg mt-2">Update PIN</button>
          </div>
        </Modal>
      )}
    </PageHeader>
  );
}
