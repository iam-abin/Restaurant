import React from 'react';
import { Switch } from '@mui/material';
import ShoppingCartCheckoutOutlinedIcon from '@mui/icons-material/ShoppingCartCheckoutOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import StarOutlineRoundedIcon from '@mui/icons-material/StarOutlineRounded';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { IBranchFeatureSettings, IPlatformFeatureSettings } from '../../types';

interface FeatureTogglesPanelProps {
    mode: 'platform' | 'branch';
    features: IPlatformFeatureSettings | IBranchFeatureSettings;
    globalFeatures?: IPlatformFeatureSettings;
    disabled?: boolean;
    onChange: (next: IPlatformFeatureSettings | IBranchFeatureSettings) => void;
}

interface ToggleRowConfig {
    key: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    group: 'Ordering' | 'Payment Methods' | 'Experience';
    checked: boolean;
    lockedGlobally?: boolean;
    onToggle: (checked: boolean) => void;
}

const FeatureTogglesPanel: React.FC<FeatureTogglesPanelProps> = ({
    mode,
    features,
    globalFeatures,
    disabled = false,
    onChange,
}) => {
    const isBranch = mode === 'branch';
    const platformFeatures = features as IPlatformFeatureSettings;

    const updateTopLevel = (field: keyof IPlatformFeatureSettings, value: boolean): void => {
        onChange({ ...features, [field]: value });
    };

    const updatePaymentMethod = (method: 'stripe' | 'cod', value: boolean): void => {
        onChange({
            ...features,
            paymentMethods: {
                ...features.paymentMethods,
                [method]: value,
            },
        });
    };

    const rows: ToggleRowConfig[] = [
        {
            key: 'checkoutEnabled',
            group: 'Ordering',
            title: 'Checkout & Order Placement',
            description: 'Allow customers to submit checkout requests and place new orders.',
            icon: <ShoppingCartCheckoutOutlinedIcon fontSize="small" />,
            checked: features.checkoutEnabled,
            lockedGlobally: isBranch && globalFeatures ? !globalFeatures.checkoutEnabled : false,
            onToggle: (checked) => updateTopLevel('checkoutEnabled', checked),
        },
        {
            key: 'cartEnabled',
            group: 'Ordering',
            title: 'Cart & Add-to-Basket',
            description: 'Allow customers to add dishes to cart and modify item quantities.',
            icon: <ShoppingBagOutlinedIcon fontSize="small" />,
            checked: features.cartEnabled,
            lockedGlobally: isBranch && globalFeatures ? !globalFeatures.cartEnabled : false,
            onToggle: (checked) => updateTopLevel('cartEnabled', checked),
        },
        {
            key: 'stripe',
            group: 'Payment Methods',
            title: 'Online Payment (Stripe)',
            description: 'Accept card, wallet, and online digital payments powered by Stripe.',
            icon: <CreditCardOutlinedIcon fontSize="small" />,
            checked: features.paymentMethods.stripe,
            lockedGlobally: isBranch && globalFeatures ? !globalFeatures.paymentMethods.stripe : false,
            onToggle: (checked) => updatePaymentMethod('stripe', checked),
        },
        {
            key: 'cod',
            group: 'Payment Methods',
            title: 'Counter Cash Payment (Branch Admin)',
            description:
                'Allow Branch Admin to create and record counter cash orders after entering customer details.',
            icon: <PaymentsOutlinedIcon fontSize="small" />,
            checked: features.paymentMethods.cod,
            lockedGlobally: isBranch && globalFeatures ? !globalFeatures.paymentMethods.cod : false,
            onToggle: (checked) => updatePaymentMethod('cod', checked),
        },
        {
            key: 'ratingsEnabled',
            group: 'Experience',
            title: 'Ratings & Reviews',
            description: 'Allow customers to rate restaurant branches and update existing scores.',
            icon: <StarOutlineRoundedIcon fontSize="small" />,
            checked: features.ratingsEnabled,
            lockedGlobally: isBranch && globalFeatures ? !globalFeatures.ratingsEnabled : false,
            onToggle: (checked) => updateTopLevel('ratingsEnabled', checked),
        },
        ...(mode === 'platform'
            ? [
                  {
                      key: 'blogsEnabled',
                      group: 'Experience' as const,
                      title: 'Public Blogs & Stories',
                      description: 'Show published blog articles and Stories navigation across storefront.',
                      icon: <ArticleOutlinedIcon fontSize="small" />,
                      checked: Boolean(platformFeatures.blogsEnabled),
                      lockedGlobally: false,
                      onToggle: (checked: boolean) => updateTopLevel('blogsEnabled', checked),
                  },
                  {
                      key: 'supportTicketsEnabled',
                      group: 'Experience' as const,
                      title: 'Customer Support Tickets',
                      description: 'Allow signed-in customers to raise new help & support tickets.',
                      icon: <ConfirmationNumberOutlinedIcon fontSize="small" />,
                      checked: Boolean(platformFeatures.supportTicketsEnabled),
                      lockedGlobally: false,
                      onToggle: (checked: boolean) => updateTopLevel('supportTicketsEnabled', checked),
                  },
                  {
                      key: 'chatbotEnabled',
                      group: 'Experience' as const,
                      title: 'AI Assistant Chatbot',
                      description: 'Show the AI assistant chatbot widget to customers and public visitors.',
                      icon: <SmartToyOutlinedIcon fontSize="small" />,
                      checked: Boolean(platformFeatures.chatbotEnabled),
                      lockedGlobally: false,
                      onToggle: (checked: boolean) => updateTopLevel('chatbotEnabled', checked),
                  },
              ]
            : []),
    ];

    const groups: Array<'Ordering' | 'Payment Methods' | 'Experience'> = [
        'Ordering',
        'Payment Methods',
        'Experience',
    ];

    return (
        <div className="space-y-4">
            {groups.map((group) => {
                const groupRows = rows.filter((row) => row.group === group);
                return (
                    <section
                        key={group}
                        className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden"
                    >
                        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                {group}
                            </h4>
                            <span className="text-[11px] font-medium text-slate-500">
                                {groupRows.filter((r) => r.checked && !r.lockedGlobally).length} /{' '}
                                {groupRows.length} enabled
                            </span>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {groupRows.map((row) => {
                                const effectiveChecked = row.lockedGlobally ? false : row.checked;
                                return (
                                    <div
                                        key={row.key}
                                        className="px-4 py-3.5 flex items-center justify-between gap-4"
                                    >
                                        <div className="flex items-start gap-3 min-w-0">
                                            <div
                                                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                                                    effectiveChecked
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : 'bg-slate-100 text-slate-400 border-slate-200'
                                                }`}
                                            >
                                                {row.icon}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="text-sm font-bold text-slate-900">
                                                        {row.title}
                                                    </p>
                                                    {row.lockedGlobally && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                                            <LockOutlinedIcon sx={{ fontSize: 11 }} />
                                                            Disabled globally by SuperAdmin
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                                                    {row.description}
                                                </p>
                                            </div>
                                        </div>

                                        <Switch
                                            checked={effectiveChecked}
                                            disabled={disabled || row.lockedGlobally}
                                            color={isBranch ? 'success' : 'primary'}
                                            onChange={(e) => row.onToggle(e.target.checked)}
                                            inputProps={{ 'aria-label': `Toggle ${row.title}` }}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                );
            })}
        </div>
    );
};

export default FeatureTogglesPanel;
