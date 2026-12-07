import React, { useState, useEffect, useRef } from 'react';
import { useTrading } from '../../context/TradingContext';
import { KycDocument, KycDetails } from '../../types';
import { SearchableCountrySelect } from '../common/SearchableCountrySelect';
import {
  ShieldCheck,
  X,
  Info,
  CreditCard,
  Car,
  BookOpen,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  FileCheck,
  Trash2,
  Clock,
  ArrowRight,
  RefreshCw,
  Lock,
  Check,
  Calendar,
} from 'lucide-react';

export const IdentityVerificationModal: React.FC = () => {
  const {
    isKycModalOpen,
    setIsKycModalOpen,
    kycStage,
    setKycStage,
    submitKyc,
    approveKyc,
    setActiveTab,
    currentUser,
  } = useTrading();

  // Form State - Starts completely EMPTY
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [documentType, setDocumentType] = useState<'national_id' | 'driving_licence' | 'passport'>('national_id');

  // Documents State - Starts completely EMPTY
  const [frontDoc, setFrontDoc] = useState<KycDocument | null>(null);
  const [backDoc, setBackDoc] = useState<KycDocument | null>(null);
  const [passportDoc, setPassportDoc] = useState<KycDocument | null>(null);

  // Field-level Validation Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Minimum age 16 requirement calculation
  const getMaxDobDate = (): string => {
    const today = new Date();
    const minAgeDate = new Date(today.getFullYear() - 16, today.getMonth(), today.getDate());
    return minAgeDate.toISOString().split('T')[0];
  };

  const calculateAge = (birthDateString: string): number => {
    if (!birthDateString) return 0;
    const parts = birthDateString.split('-');
    if (parts.length !== 3) return 0;
    const birthYear = parseInt(parts[0], 10);
    const birthMonth = parseInt(parts[1], 10) - 1;
    const birthDay = parseInt(parts[2], 10);
    const birth = new Date(birthYear, birthMonth, birthDay);
    if (isNaN(birth.getTime())) return 0;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  const validateDob = (val: string): string => {
    if (!val.trim()) {
      return 'Date of birth is required.';
    }
    const maxDate = getMaxDobDate();
    const age = calculateAge(val);
    if (age < 16 || val > maxDate) {
      return 'You must be at least 16 years old to continue verification.';
    }
    return '';
  };

  const dobInputRef = useRef<HTMLInputElement>(null);

  // 25-Second Verification Progress State
  const [progress, setProgress] = useState<number>(0);
  const [stageStep, setStageStep] = useState<number>(0); // 0: Document Check, 1: Identity Review, 2: Account Verification
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Ensure that already verified accounts never run the verification process again
  useEffect(() => {
    if (currentUser.isVerified && isKycModalOpen) {
      setKycStage('approved');
    }
  }, [currentUser.isVerified, isKycModalOpen, setKycStage]);

  // Reset form when modal opens anew if stage is 'form'
  useEffect(() => {
    if (!isKycModalOpen) {
      if (timerRef.current) clearInterval(timerRef.current);
    }
  }, [isKycModalOpen]);

  // Handle Exactly 25 SECONDS verification simulation
  useEffect(() => {
    if (kycStage !== 'processing') {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    setProgress(0);
    setStageStep(0);

    const totalDurationMs = 25000; // 25 SECONDS
    const tickIntervalMs = 100;
    let elapsedMs = 0;

    const interval = setInterval(() => {
      elapsedMs += tickIntervalMs;
      const currentPercent = Math.min(100, Math.round((elapsedMs / totalDurationMs) * 100));
      setProgress(currentPercent);

      // Milestone transitions across 25 seconds
      if (elapsedMs >= 8000 && elapsedMs < 16000) {
        setStageStep(1); // Document Check completed, Identity Review analyzing
      } else if (elapsedMs >= 16000) {
        setStageStep(2); // Identity Review completed, Account Verification analyzing
      }

      if (elapsedMs >= totalDurationMs) {
        clearInterval(interval);
        setProgress(100);
        setStageStep(3); // All stages complete
        approveKyc();
      }
    }, tickIntervalMs);

    timerRef.current = interval;

    return () => clearInterval(interval);
  }, [kycStage]);

  if (!isKycModalOpen) return null;

  // File Upload Handlers
  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'front' | 'back' | 'passport'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const newDoc: KycDocument = {
      name: file.name,
      size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      url: URL.createObjectURL(file),
      type: file.type,
    };

    if (target === 'front') {
      setFrontDoc(newDoc);
      setErrors((prev) => ({ ...prev, frontDoc: '' }));
    }
    if (target === 'back') {
      setBackDoc(newDoc);
      setErrors((prev) => ({ ...prev, backDoc: '' }));
    }
    if (target === 'passport') {
      setPassportDoc(newDoc);
      setErrors((prev) => ({ ...prev, passportDoc: '' }));
    }
  };

  // Complete Validation
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!fullName.trim()) {
      newErrors.fullName = 'Full Legal Name is required.';
    }
    const dobError = validateDob(dob);
    if (dobError) {
      newErrors.dob = dobError;
    }
    if (!idNumber.trim()) {
      newErrors.idNumber = 'ID / Document number is required.';
    }
    if (!country.trim()) {
      newErrors.country = 'Country of residence is required.';
    }
    if (!city.trim()) {
      newErrors.city = 'State or city is required.';
    }
    if (!zipCode.trim()) {
      newErrors.zipCode = 'ZIP / Postal Code is required.';
    }

    if (documentType === 'passport') {
      if (!passportDoc) {
        newErrors.passportDoc = 'Passport document is required.';
      }
    } else {
      if (!frontDoc) {
        newErrors.frontDoc = 'Front side of ID is required.';
      }
      if (!backDoc) {
        newErrors.backDoc = 'Back side of ID is required.';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // FIRST perform complete validation
    const isValid = validateForm();
    if (!isValid) {
      // Stay on the verification form, highlight missing sections in red, do NOT proceed
      return;
    }

    const details: KycDetails = {
      fullName: fullName.trim(),
      dob: dob.trim(),
      idNumber: idNumber.trim(),
      country: country.trim(),
      city: city.trim(),
      zipCode: zipCode.trim(),
      documentType,
      frontDocument: frontDoc || undefined,
      backDocument: backDoc || undefined,
      passportDocument: passportDoc || undefined,
    };

    submitKyc(details);
  };

  const handleProceedToDashboard = () => {
    setIsKycModalOpen(false);
    setActiveTab('accounts');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto animate-fadeIn select-none">
      <div className="relative w-full max-w-2xl bg-[#F8F9FA] border border-[#E0E0E0] rounded-3xl text-[#222222] shadow-2xl my-auto overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Bar: Burgundy red (#A81932) with white title & close button */}
        <div className="flex items-center justify-between p-5 sm:p-6 bg-[#A81932] text-white shrink-0 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white shadow-inner shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              {/* Title must be ONLY: "Identity Verification" */}
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Identity Verification
              </h2>
              {/* Subtitle */}
              <p className="text-xs text-white/80 mt-0.5">
                Complete your verification to unlock live trading, deposits, and withdrawals
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsKycModalOpen(false)}
            className="p-2 text-white/80 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* ============================================================== */}
          {/* VIEW 1: KYC FORM */}
          {/* ============================================================== */}
          {kycStage === 'form' && (
            <form onSubmit={handleFormSubmit} className="space-y-5" noValidate>
              {/* Verification Guidelines: Soft light amber/cream background with dark charcoal text */}
              <div className="bg-[#FFF8EE] border border-amber-300/80 rounded-2xl p-4 flex items-start gap-3 shadow-2xs">
                <div className="p-1.5 bg-amber-500/20 text-amber-800 rounded-lg mt-0.5 shrink-0">
                  <Info size={16} />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-amber-950">
                    Verification Guidelines
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Please provide your official legal details and upload high-resolution photos of your identification document. Once submitted, our verification process will securely review the information provided.
                  </p>
                </div>
              </div>

              {/* SECTION 1: PERSONAL DETAILS */}
              <div className="bg-white rounded-2xl border border-[#E0E0E0] p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                    1. PERSONAL DETAILS
                  </h3>
                  <span className="text-[11px] text-slate-500">* Required fields</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Full Legal Name */}
                  <div>
                    <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                      Full Legal Name *
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: '' }));
                      }}
                      placeholder="Enter your full legal name"
                      className={`w-full px-3.5 py-2.5 bg-white rounded-xl text-xs text-[#222222] placeholder:text-slate-400 focus:outline-none transition-colors ${
                        errors.fullName
                          ? 'border-2 border-red-500 bg-red-50/50 focus:ring-1 focus:ring-red-500'
                          : 'border border-[#CCCCCC] focus:ring-2 focus:ring-[#A81932] focus:border-transparent'
                      }`}
                    />
                    {errors.fullName && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium flex items-center gap-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>{errors.fullName}</span>
                      </p>
                    )}
                  </div>

                  {/* Date of Birth */}
                  <div>
                    <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                      Date of Birth *
                    </label>
                    <div className="relative">
                      <input
                        ref={dobInputRef}
                        type="date"
                        max={getMaxDobDate()}
                        value={dob}
                        onClick={() => {
                          try {
                            dobInputRef.current?.showPicker?.();
                          } catch {
                            // ignore fallback
                          }
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDob(val);
                          const err = validateDob(val);
                          setErrors((prev) => ({ ...prev, dob: err }));
                        }}
                        className={`w-full px-3.5 py-2.5 pr-10 bg-white rounded-xl text-xs text-[#222222] placeholder:text-slate-400 focus:outline-none transition-colors cursor-pointer [color-scheme:light] ${
                          errors.dob
                            ? 'border-2 border-red-500 bg-red-50/50 focus:ring-1 focus:ring-red-500'
                            : 'border border-[#CCCCCC] focus:ring-2 focus:ring-[#A81932] focus:border-transparent'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            dobInputRef.current?.showPicker?.();
                          } catch {}
                        }}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-[#A81932] transition-colors"
                        title="Open calendar"
                      >
                        <Calendar size={15} />
                      </button>
                    </div>
                    {errors.dob && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium flex items-center gap-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>{errors.dob}</span>
                      </p>
                    )}
                  </div>

                  {/* ID / Document Number */}
                  <div>
                    <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                      ID / Document Number *
                    </label>
                    <input
                      type="text"
                      value={idNumber}
                      onChange={(e) => {
                        setIdNumber(e.target.value);
                        if (errors.idNumber) setErrors((prev) => ({ ...prev, idNumber: '' }));
                      }}
                      placeholder="Enter document number"
                      className={`w-full px-3.5 py-2.5 bg-white rounded-xl text-xs text-[#222222] placeholder:text-slate-400 focus:outline-none transition-colors ${
                        errors.idNumber
                          ? 'border-2 border-red-500 bg-red-50/50 focus:ring-1 focus:ring-red-500'
                          : 'border border-[#CCCCCC] focus:ring-2 focus:ring-[#A81932] focus:border-transparent'
                      }`}
                    />
                    {errors.idNumber && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium flex items-center gap-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>{errors.idNumber}</span>
                      </p>
                    )}
                  </div>

                  {/* Country of Residence */}
                  <div>
                    <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                      Country of Residence *
                    </label>
                    <SearchableCountrySelect
                      value={country}
                      theme="light"
                      placeholder="Select country of residence"
                      error={errors.country}
                      onChange={(selected) => {
                        setCountry(selected.name);
                        if (errors.country) setErrors((prev) => ({ ...prev, country: '' }));
                      }}
                    />
                    {errors.country && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium flex items-center gap-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>{errors.country}</span>
                      </p>
                    )}
                  </div>

                  {/* State or City */}
                  <div>
                    <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                      State or City *
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => {
                        setCity(e.target.value);
                        if (errors.city) setErrors((prev) => ({ ...prev, city: '' }));
                      }}
                      placeholder="Enter state or city"
                      className={`w-full px-3.5 py-2.5 bg-white rounded-xl text-xs text-[#222222] placeholder:text-slate-400 focus:outline-none transition-colors ${
                        errors.city
                          ? 'border-2 border-red-500 bg-red-50/50 focus:ring-1 focus:ring-red-500'
                          : 'border border-[#CCCCCC] focus:ring-2 focus:ring-[#A81932] focus:border-transparent'
                      }`}
                    />
                    {errors.city && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium flex items-center gap-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>{errors.city}</span>
                      </p>
                    )}
                  </div>

                  {/* ZIP / Postal Code */}
                  <div>
                    <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                      ZIP / Postal Code *
                    </label>
                    <input
                      type="text"
                      value={zipCode}
                      onChange={(e) => {
                        setZipCode(e.target.value);
                        if (errors.zipCode) setErrors((prev) => ({ ...prev, zipCode: '' }));
                      }}
                      placeholder="Enter ZIP / Postal Code"
                      className={`w-full px-3.5 py-2.5 bg-white rounded-xl text-xs text-[#222222] placeholder:text-slate-400 focus:outline-none transition-colors ${
                        errors.zipCode
                          ? 'border-2 border-red-500 bg-red-50/50 focus:ring-1 focus:ring-red-500'
                          : 'border border-[#CCCCCC] focus:ring-2 focus:ring-[#A81932] focus:border-transparent'
                      }`}
                    />
                    {errors.zipCode && (
                      <p className="text-[11px] text-red-600 mt-1 font-medium flex items-center gap-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>{errors.zipCode}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* SECTION 2: CHOOSE IDENTIFICATION DOCUMENT */}
              <div className="bg-white rounded-2xl border border-[#E0E0E0] p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                    2. CHOOSE IDENTIFICATION DOCUMENT
                  </h3>
                  <span className="text-[11px] text-slate-500">Select one</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* National ID Card */}
                  <button
                    type="button"
                    onClick={() => {
                      setDocumentType('national_id');
                      setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.passportDoc;
                        return copy;
                      });
                    }}
                    className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      documentType === 'national_id'
                        ? 'bg-[#A81932]/10 border-2 border-[#A81932] text-[#222222] shadow-sm ring-1 ring-[#A81932]/20'
                        : 'bg-white border-[#E0E0E0] text-slate-600 hover:border-slate-300 hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-3">
                      <div className={`p-2 rounded-xl ${documentType === 'national_id' ? 'bg-[#A81932] text-white shadow-xs' : 'bg-slate-100 text-slate-600'}`}>
                        <CreditCard size={18} />
                      </div>
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        documentType === 'national_id' ? 'border-[#A81932] bg-[#A81932]' : 'border-slate-300'
                      }`}>
                        {documentType === 'national_id' && <Check size={10} className="text-white" />}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#222222]">National ID</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Government issue</div>
                    </div>
                  </button>

                  {/* Driving Licence */}
                  <button
                    type="button"
                    onClick={() => {
                      setDocumentType('driving_licence');
                      setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.passportDoc;
                        return copy;
                      });
                    }}
                    className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      documentType === 'driving_licence'
                        ? 'bg-[#A81932]/10 border-2 border-[#A81932] text-[#222222] shadow-sm ring-1 ring-[#A81932]/20'
                        : 'bg-white border-[#E0E0E0] text-slate-600 hover:border-slate-300 hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-3">
                      <div className={`p-2 rounded-xl ${documentType === 'driving_licence' ? 'bg-[#A81932] text-white shadow-xs' : 'bg-slate-100 text-slate-600'}`}>
                        <Car size={18} />
                      </div>
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        documentType === 'driving_licence' ? 'border-[#A81932] bg-[#A81932]' : 'border-slate-300'
                      }`}>
                        {documentType === 'driving_licence' && <Check size={10} className="text-white" />}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#222222]">Driving Licence</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Full driver's license</div>
                    </div>
                  </button>

                  {/* Passport */}
                  <button
                    type="button"
                    onClick={() => {
                      setDocumentType('passport');
                      setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.frontDoc;
                        delete copy.backDoc;
                        return copy;
                      });
                    }}
                    className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      documentType === 'passport'
                        ? 'bg-[#A81932]/10 border-2 border-[#A81932] text-[#222222] shadow-sm ring-1 ring-[#A81932]/20'
                        : 'bg-white border-[#E0E0E0] text-slate-600 hover:border-slate-300 hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-3">
                      <div className={`p-2 rounded-xl ${documentType === 'passport' ? 'bg-[#A81932] text-white shadow-xs' : 'bg-slate-100 text-slate-600'}`}>
                        <BookOpen size={18} />
                      </div>
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        documentType === 'passport' ? 'border-[#A81932] bg-[#A81932]' : 'border-slate-300'
                      }`}>
                        {documentType === 'passport' && <Check size={10} className="text-white" />}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#222222]">Passport</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">International passport</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* SECTION 3: DOCUMENT UPLOAD */}
              <div className="bg-white rounded-2xl border border-[#E0E0E0] p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                    3. DOCUMENT UPLOAD
                  </h3>
                  <span className="text-[11px] text-slate-500">Manual upload required</span>
                </div>

                {documentType === 'passport' ? (
                  /* Single Passport Upload Box */
                  <div>
                    <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                      Passport Document *
                    </label>
                    {passportDoc ? (
                      <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl p-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700">
                            <FileCheck size={20} />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#222222]">{passportDoc.name}</div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                              <span>{passportDoc.size}</span>
                              <span>•</span>
                              <span className="text-emerald-600 font-semibold flex items-center gap-1">
                                <CheckCircle2 size={12} /> Ready
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPassportDoc(null)}
                          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove document"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <label
                          className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer flex flex-col items-center justify-center block bg-[#F8F9FA] hover:bg-white ${
                            errors.passportDoc
                              ? 'border-red-500 bg-red-50/50'
                              : 'border-[#CCCCCC] hover:border-[#A81932]'
                          }`}
                        >
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={(e) => handleFileUpload(e, 'passport')}
                            className="hidden"
                          />
                          <div className="w-10 h-10 rounded-full bg-[#A81932]/10 flex items-center justify-center text-[#A81932] mb-2">
                            <UploadCloud size={20} />
                          </div>
                          <div className="text-xs font-bold text-[#222222]">
                            Drag & drop or Click to upload
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            JPG, PNG, PDF up to 10MB
                          </div>
                        </label>
                        {errors.passportDoc && (
                          <p className="text-[11px] text-red-600 mt-1.5 font-medium flex items-center gap-1">
                            <AlertCircle size={12} className="shrink-0" />
                            <span>{errors.passportDoc}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  /* Front & Back Dual Upload Boxes */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Front Side */}
                    <div>
                      <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                        Front Side *
                      </label>
                      {frontDoc ? (
                        <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl p-3.5 flex items-center justify-between">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                              <FileCheck size={18} />
                            </div>
                            <div className="truncate">
                              <div className="text-xs font-bold text-[#222222] truncate">{frontDoc.name}</div>
                              <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                                <span>{frontDoc.size}</span>
                                <span>•</span>
                                <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                                  <CheckCircle2 size={10} /> Ready
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setFrontDoc(null)}
                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                            title="Remove"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ) : (
                        <div>
                          <label
                            className={`border-2 border-dashed rounded-2xl p-5 text-center transition-all cursor-pointer flex flex-col items-center justify-center block bg-[#F8F9FA] hover:bg-white ${
                              errors.frontDoc
                                ? 'border-red-500 bg-red-50/50'
                                : 'border-[#CCCCCC] hover:border-[#A81932]'
                            }`}
                          >
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              onChange={(e) => handleFileUpload(e, 'front')}
                              className="hidden"
                            />
                            <div className="w-8 h-8 rounded-full bg-[#A81932]/10 flex items-center justify-center text-[#A81932] mb-1.5">
                              <UploadCloud size={16} />
                            </div>
                            <div className="text-xs font-bold text-[#222222]">
                              Front Side Document
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              Click to upload (JPG, PNG, PDF)
                            </div>
                          </label>
                          {errors.frontDoc && (
                            <p className="text-[11px] text-red-600 mt-1.5 font-medium flex items-center gap-1">
                              <AlertCircle size={12} className="shrink-0" />
                              <span>{errors.frontDoc}</span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Back Side */}
                    <div>
                      <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                        Back Side *
                      </label>
                      {backDoc ? (
                        <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl p-3.5 flex items-center justify-between">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                              <FileCheck size={18} />
                            </div>
                            <div className="truncate">
                              <div className="text-xs font-bold text-[#222222] truncate">{backDoc.name}</div>
                              <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                                <span>{backDoc.size}</span>
                                <span>•</span>
                                <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                                  <CheckCircle2 size={10} /> Ready
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBackDoc(null)}
                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                            title="Remove"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ) : (
                        <div>
                          <label
                            className={`border-2 border-dashed rounded-2xl p-5 text-center transition-all cursor-pointer flex flex-col items-center justify-center block bg-[#F8F9FA] hover:bg-white ${
                              errors.backDoc
                                ? 'border-red-500 bg-red-50/50'
                                : 'border-[#CCCCCC] hover:border-[#A81932]'
                            }`}
                          >
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              onChange={(e) => handleFileUpload(e, 'back')}
                              className="hidden"
                            />
                            <div className="w-8 h-8 rounded-full bg-[#A81932]/10 flex items-center justify-center text-[#A81932] mb-1.5">
                              <UploadCloud size={16} />
                            </div>
                            <div className="text-xs font-bold text-[#222222]">
                              Back Side Document
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              Click to upload (JPG, PNG, PDF)
                            </div>
                          </label>
                          {errors.backDoc && (
                            <p className="text-[11px] text-red-600 mt-1.5 font-medium flex items-center gap-1">
                              <AlertCircle size={12} className="shrink-0" />
                              <span>{errors.backDoc}</span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Submit CTA: Solid burgundy red (#A81932) */}
              <div className="pt-1">
                <button
                  type="submit"
                  className="w-full py-4 bg-[#A81932] hover:bg-[#8F152A] text-white font-extrabold text-sm rounded-2xl shadow-md transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Submit for Verification →</span>
                </button>
                <div className="text-center mt-2.5 text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                  <Lock size={12} className="text-emerald-600" />
                  <span>Your information is secured with institutional 256-bit SSL encryption</span>
                </div>
              </div>
            </form>
          )}

          {/* ============================================================== */}
          {/* VIEW 2: VERIFICATION PROGRESS (25 SECONDS, NO NUMERICAL COUNTDOWN) */}
          {/* ============================================================== */}
          {kycStage === 'processing' && (
            <div className="space-y-6 py-6 text-center bg-white rounded-2xl border border-[#E0E0E0] p-6 shadow-xs">
              {/* Spinner Icon */}
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-4 border-[#A81932]/20 border-t-[#A81932] animate-spin" />
                <div className="absolute inset-2 rounded-full bg-[#A81932]/10 animate-ping opacity-30" />
                <div className="w-12 h-12 rounded-full bg-[#A81932]/10 border border-[#A81932]/30 flex items-center justify-center shadow-md shadow-[#A81932]/10">
                  <ShieldCheck className="w-6 h-6 text-[#A81932]" />
                </div>
              </div>

              {/* Progress Headings */}
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-[#222222] tracking-tight">
                  Please hold on while we verify your ID document...
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  Our verification process is reviewing the submitted information and documents.
                </p>
              </div>

              {/* Animated Glowing Progress Bar (0% to 100% over 25 seconds) */}
              <div className="space-y-2 max-w-lg mx-auto">
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-[#E0E0E0] shadow-inner">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#A81932] via-[#C52243] to-emerald-500 transition-all duration-300 shadow-sm"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              {/* Verification Stages */}
              <div className="space-y-3 max-w-lg mx-auto text-left pt-2">
                {/* Stage 1: DOCUMENT CHECK */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  stageStep >= 1
                    ? 'bg-emerald-50/50 border-emerald-300 text-[#222222]'
                    : 'bg-[#A81932]/5 border-[#A81932]/40 shadow-xs ring-1 ring-[#A81932]/20 text-[#222222]'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        stageStep >= 1
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-[#A81932]/15 text-[#A81932]'
                      }`}>
                        {stageStep >= 1 ? (
                          <CheckCircle2 size={18} />
                        ) : (
                          <RefreshCw size={16} className="animate-spin" />
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wide text-[#222222]">
                          1. DOCUMENT CHECK
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {stageStep >= 1 ? 'Document authenticity confirmed' : 'Analyzing document security features...'}
                        </div>
                      </div>
                    </div>

                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                      stageStep >= 1
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-[#A81932]/15 text-[#A81932] border border-[#A81932]/30 animate-pulse'
                    }`}>
                      {stageStep >= 1 ? 'PASSED' : 'ANALYZING...'}
                    </span>
                  </div>
                </div>

                {/* Stage 2: IDENTITY REVIEW */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  stageStep >= 2
                    ? 'bg-emerald-50/50 border-emerald-300 text-[#222222]'
                    : stageStep === 1
                    ? 'bg-[#A81932]/5 border-[#A81932]/40 shadow-xs ring-1 ring-[#A81932]/20 text-[#222222]'
                    : 'bg-slate-50 border-[#E0E0E0] text-slate-400'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        stageStep >= 2
                          ? 'bg-emerald-100 text-emerald-700'
                          : stageStep === 1
                          ? 'bg-[#A81932]/15 text-[#A81932]'
                          : 'bg-slate-200 text-slate-400'
                      }`}>
                        {stageStep >= 2 ? (
                          <CheckCircle2 size={18} />
                        ) : stageStep === 1 ? (
                          <RefreshCw size={16} className="animate-spin" />
                        ) : (
                          <Clock size={16} />
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wide text-[#222222]">
                          2. IDENTITY REVIEW
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {stageStep >= 2 ? 'Identity verified' : stageStep === 1 ? 'Matching personal credentials...' : 'Pending document check'}
                        </div>
                      </div>
                    </div>

                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                      stageStep >= 2
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : stageStep === 1
                        ? 'bg-[#A81932]/15 text-[#A81932] border border-[#A81932]/30 animate-pulse'
                        : 'bg-slate-200 text-slate-500'
                    }`}>
                      {stageStep >= 2 ? 'VERIFIED' : stageStep === 1 ? 'CHECKING...' : 'QUEUED'}
                    </span>
                  </div>
                </div>

                {/* Stage 3: ACCOUNT VERIFICATION */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  stageStep >= 3
                    ? 'bg-emerald-50/50 border-emerald-300 text-[#222222]'
                    : stageStep === 2
                    ? 'bg-[#A81932]/5 border-[#A81932]/40 shadow-xs ring-1 ring-[#A81932]/20 text-[#222222]'
                    : 'bg-slate-50 border-[#E0E0E0] text-slate-400'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        stageStep >= 3
                          ? 'bg-emerald-100 text-emerald-700'
                          : stageStep === 2
                          ? 'bg-[#A81932]/15 text-[#A81932]'
                          : 'bg-slate-200 text-slate-400'
                      }`}>
                        {stageStep >= 3 ? (
                          <CheckCircle2 size={18} />
                        ) : stageStep === 2 ? (
                          <RefreshCw size={16} className="animate-spin" />
                        ) : (
                          <Clock size={16} />
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wide text-[#222222]">
                          3. ACCOUNT VERIFICATION
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {stageStep >= 3 ? 'Trading account unlocked' : stageStep === 2 ? 'Clearing compliance registers...' : 'Pending identity review'}
                        </div>
                      </div>
                    </div>

                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                      stageStep >= 3
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : stageStep === 2
                        ? 'bg-[#A81932]/15 text-[#A81932] border border-[#A81932]/30 animate-pulse'
                        : 'bg-slate-200 text-slate-500'
                    }`}>
                      {stageStep >= 3 ? 'CLEARED' : stageStep === 2 ? 'CHECKING...' : 'QUEUED'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 3: FINAL SUCCESS SCREEN */}
          {/* ============================================================== */}
          {kycStage === 'approved' && (
            <div className="text-center space-y-6 py-6 animate-scaleUp bg-white rounded-2xl border border-[#E0E0E0] p-6 shadow-xs">
              {/* Checkmark ✓ */}
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-emerald-500/10 animate-ping opacity-40" />
                <div className="w-20 h-20 rounded-full bg-emerald-50 border-2 border-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/15">
                  <span className="text-4xl font-black text-emerald-600 select-none">✓</span>
                </div>
              </div>

              <div className="space-y-2">
                {/* Title */}
                <h3 className="text-2xl font-black text-[#222222] tracking-tight">
                  Congratulations! You have been verified.
                </h3>
                {/* Supporting text */}
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  Your identity verification has been completed successfully. Your account is now ready to access the dashboard.
                </p>
              </div>

              {/* Proceed to Dashboard Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleProceedToDashboard}
                  className="w-full max-w-md py-4 bg-[#A81932] hover:bg-[#8F152A] text-white font-extrabold text-sm rounded-2xl shadow-md transition-all active:scale-[0.99] flex items-center justify-center gap-2 mx-auto cursor-pointer"
                >
                  <span>Proceed to Dashboard</span>
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
