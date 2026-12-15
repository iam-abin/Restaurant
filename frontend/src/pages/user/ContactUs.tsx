import { ChangeEvent, FormEvent, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { CircularProgress } from '@mui/material';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import SupportAgentOutlinedIcon from '@mui/icons-material/SupportAgentOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';

import { submitContactUsApi } from '../../api/apiMethods';
import { useAppSelector } from '../../redux/hooks';
import { ContactUsFormSchema, contactUsSchema, validateWithSchema } from '../../schema';
import { ISupportRequest, UserRole } from '../../types';
import { checkRole, hotToastMessage } from '../../utils';

const INITIAL_FORM: ContactUsFormSchema = {
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
};

const inputClass =
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all';

const ContactUs: React.FC = () => {
    const authUser = useAppSelector((store) => store.authReducer.authData);
    const isLoggedInCustomer = checkRole(UserRole.USER, authUser?.role);

    const [form, setForm] = useState<ContactUsFormSchema>(INITIAL_FORM);
    const [errors, setErrors] = useState<Partial<Record<keyof ContactUsFormSchema, string>>>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [submittedInquiry, setSubmittedInquiry] = useState<ISupportRequest | null>(null);

    // Logged-in customers only use the Raise a Ticket workflow
    if (isLoggedInCustomer) {
        return <Navigate to="/raise-ticket" replace />;
    }

    const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        if (errors[name as keyof ContactUsFormSchema]) {
            setErrors((prev) => ({ ...prev, [name]: undefined }));
        }
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
        e.preventDefault();
        setErrors({});
        const validation = validateWithSchema(contactUsSchema, form);
        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof ContactUsFormSchema, string>>);
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await submitContactUsApi(validation.data);
            setSubmittedInquiry(response.data as ISupportRequest);
            setForm(INITIAL_FORM);
            hotToastMessage(response.message, 'success');
        } catch (err: unknown) {
            hotToastMessage((err as Error).message || 'Unable to submit message.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="py-10 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Info Panel */}
                <aside className="lg:col-span-5 rounded-3xl bg-slate-950 text-white p-7 sm:p-8 space-y-6 shadow-xl border border-slate-800">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-semibold">
                        <SupportAgentOutlinedIcon sx={{ fontSize: 15 }} />
                        Contact Restro Team
                    </span>

                    <div className="space-y-2">
                        <h1 className="text-3xl font-black tracking-tight">
                            We&apos;d love to hear from you
                        </h1>
                        <p className="text-sm text-slate-300 leading-relaxed">
                            Have a question about menu offerings, branch locations, bulk orders, or partnering
                            with Restro? Send us a message and our Super Admin desk will respond directly.
                        </p>
                    </div>

                    <div className="space-y-4 pt-2 border-t border-slate-800 text-sm">
                        <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-white/10 text-amber-300 flex items-center justify-center shrink-0">
                                <MailOutlineIcon fontSize="small" />
                            </div>
                            <div>
                                <p className="font-semibold text-white">General Inquiries</p>
                                <p className="text-xs text-slate-400">
                                    Messages submitted here are routed directly to Restro HQ.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-white/10 text-emerald-300 flex items-center justify-center shrink-0">
                                <AccessTimeOutlinedIcon fontSize="small" />
                            </div>
                            <div>
                                <p className="font-semibold text-white">Fast Response SLA</p>
                                <p className="text-xs text-slate-400">
                                    Typically reviewed within a few hours during daily service windows.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-xs text-slate-300 space-y-2">
                        <p className="font-semibold text-white">Already placed an order?</p>
                        <p>
                            Sign in to your customer account to track orders and raise priority support
                            tickets tied to your orders.
                        </p>
                        <Link
                            to="/auth"
                            className="inline-block font-bold text-amber-400 hover:text-amber-300 pt-1"
                        >
                            Customer Sign In &rarr;
                        </Link>
                    </div>
                </aside>

                {/* Right Form Panel */}
                <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
                    {submittedInquiry ? (
                        <div className="py-10 text-center space-y-4">
                            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
                                <CheckCircleOutlineIcon sx={{ fontSize: 32 }} />
                            </div>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                                    Reference {submittedInquiry.ticketNumber}
                                </p>
                                <h2 className="text-2xl font-black text-slate-900 mt-1">Inquiry Received!</h2>
                                <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
                                    Thank you, <span className="font-semibold">{submittedInquiry.name}</span>.
                                    Our team has received your message and will reply to{' '}
                                    <span className="font-semibold">{submittedInquiry.email}</span>.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSubmittedInquiry(null)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-orange-600 text-white transition-colors"
                            >
                                Send Another Message
                            </button>
                        </div>
                    ) : (
                        <form noValidate onSubmit={handleSubmit} className="space-y-5">
                            <div>
                                <h2 className="text-xl font-black text-slate-900">Contact Us</h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Fill out the form below and we&apos;ll get back to you shortly.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label
                                        htmlFor="contact-name"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Full Name
                                    </label>
                                    <input
                                        id="contact-name"
                                        type="text"
                                        name="name"
                                        value={form.name}
                                        onChange={handleChange}
                                        placeholder="Enter your full name"
                                        className={inputClass}
                                    />
                                    {errors.name && (
                                        <p className="mt-1 text-xs text-rose-600">{errors.name}</p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="contact-email"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Email Address <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        id="contact-email"
                                        type="email"
                                        name="email"
                                        value={form.email}
                                        onChange={handleChange}
                                        placeholder="you@example.com"
                                        className={inputClass}
                                    />
                                    {errors.email && (
                                        <p className="mt-1 text-xs text-rose-600">{errors.email}</p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="contact-phone"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Phone (Optional)
                                    </label>
                                    <input
                                        id="contact-phone"
                                        type="tel"
                                        inputMode="numeric"
                                        maxLength={10}
                                        name="phone"
                                        value={form.phone ?? ''}
                                        onChange={handleChange}
                                        placeholder="10-digit mobile number"
                                        className={inputClass}
                                    />
                                    {errors.phone && (
                                        <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="contact-subject"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Subject
                                    </label>
                                    <input
                                        id="contact-subject"
                                        type="text"
                                        name="subject"
                                        value={form.subject}
                                        onChange={handleChange}
                                        placeholder="How can we help?"
                                        className={inputClass}
                                    />
                                    {errors.subject && (
                                        <p className="mt-1 text-xs text-rose-600">{errors.subject}</p>
                                    )}
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="contact-message"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Message
                                </label>
                                <textarea
                                    id="contact-message"
                                    name="message"
                                    rows={5}
                                    value={form.message}
                                    onChange={handleChange}
                                    placeholder="Share details of your question or inquiry..."
                                    className={inputClass}
                                />
                                {errors.message && (
                                    <p className="mt-1 text-xs text-rose-600">{errors.message}</p>
                                )}
                            </div>

                            <div className="flex justify-end pt-1">
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-bold bg-slate-900 hover:bg-orange-600 text-white shadow-sm disabled:opacity-60 transition-colors"
                                >
                                    {isSubmitting ? (
                                        <CircularProgress size={14} color="inherit" />
                                    ) : (
                                        <SendOutlinedIcon sx={{ fontSize: 15 }} />
                                    )}
                                    <span>{isSubmitting ? 'Sending...' : 'Send Message'}</span>
                                </button>
                            </div>
                        </form>
                    )}
                </section>
            </div>
        </div>
    );
};

export default ContactUs;
