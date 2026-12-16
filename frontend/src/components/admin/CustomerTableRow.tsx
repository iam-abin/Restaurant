import { Avatar, Button, Chip } from '@mui/material';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import { IAdminSessionTargetUser, ICustomerAdminItem, UserRole } from '../../types';

interface ICustomerTableRowProps {
    customer: ICustomerAdminItem;
    isSuperAdmin: boolean;
    onManage: (customer: ICustomerAdminItem) => void;
    onViewSessions: (target: IAdminSessionTargetUser) => void;
    onToggleBlock: (customer: ICustomerAdminItem) => void;
}

const CustomerTableRow: React.FC<ICustomerTableRowProps> = ({
    customer,
    isSuperAdmin,
    onManage,
    onViewSessions,
    onToggleBlock,
}) => {
    return (
        <tr className="hover:bg-slate-50/70 transition-colors">
            <td className="py-3.5 px-5">
                <div className="flex items-center gap-3">
                    <Avatar
                        src={customer.imageUrl || undefined}
                        sx={{
                            width: 40,
                            height: 40,
                            bgcolor: '#eef2ff',
                            color: '#4338ca',
                            fontWeight: 700,
                            fontSize: '0.9rem',
                        }}
                    >
                        {customer.name?.[0]?.toUpperCase() || 'C'}
                    </Avatar>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-slate-900 truncate">{customer.name}</p>
                            {customer.isVerified && (
                                <VerifiedOutlinedIcon
                                    sx={{ fontSize: 15 }}
                                    className="text-indigo-500 shrink-0"
                                />
                            )}
                        </div>
                        <p className="text-xs text-slate-500 truncate">{customer.email}</p>
                    </div>
                </div>
            </td>

            <td className="py-3.5 px-4">
                <p className="text-xs font-medium text-slate-800">{customer.phone ?? 'No phone'}</p>
                <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[200px]">
                    {customer.address?.city
                        ? `${customer.address.city}${
                              customer.address.country ? `, ${customer.address.country}` : ''
                          }`
                        : 'No address'}
                </p>
            </td>

            <td className="py-3.5 px-4">
                {customer.branches && customer.branches.length > 0 ? (
                    <div className="flex flex-wrap gap-1 max-w-[220px]">
                        {customer.branches.slice(0, 2).map((b) => (
                            <span
                                key={b._id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200"
                            >
                                <StorefrontOutlinedIcon sx={{ fontSize: 12 }} />
                                {b.name}
                            </span>
                        ))}
                        {customer.branches.length > 2 && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                +{customer.branches.length - 2} more
                            </span>
                        )}
                    </div>
                ) : (
                    <span className="text-xs text-slate-400">No orders yet</span>
                )}
            </td>

            <td className="py-3.5 px-4">
                <p className="text-xs font-bold text-slate-900">
                    {customer.totalOrders} order
                    {customer.totalOrders === 1 ? '' : 's'}
                    <span className="text-slate-400 font-normal"> &bull; </span>
                    <span className="text-emerald-700">
                        &#8377;{(customer.totalSpent ?? 0).toLocaleString('en-IN')}
                    </span>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                    {customer.lastOrderAt
                        ? `Last: ${new Date(customer.lastOrderAt).toLocaleDateString('en-IN')}`
                        : 'Never ordered'}
                </p>
            </td>

            <td className="py-3.5 px-4">
                <Chip
                    size="small"
                    label={customer.isBlocked ? 'Blocked' : 'Active'}
                    color={customer.isBlocked ? 'error' : 'success'}
                    variant="outlined"
                />
            </td>

            <td className="py-3.5 px-5 text-right">
                <div className="inline-flex items-center gap-2">
                    <Button
                        size="small"
                        variant="outlined"
                        startIcon={<ManageAccountsOutlinedIcon sx={{ fontSize: 16 }} />}
                        onClick={() => onManage(customer)}
                        sx={{
                            textTransform: 'none',
                            borderRadius: '10px',
                            fontWeight: 600,
                        }}
                    >
                        Manage
                    </Button>
                    {isSuperAdmin && (
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<DevicesOutlinedIcon sx={{ fontSize: 16 }} />}
                            onClick={() =>
                                onViewSessions({
                                    _id: customer._id,
                                    name: customer.name,
                                    email: customer.email,
                                    role: UserRole.USER,
                                })
                            }
                            sx={{
                                textTransform: 'none',
                                borderRadius: '10px',
                                fontWeight: 600,
                            }}
                        >
                            Sessions
                        </Button>
                    )}
                    <Button
                        size="small"
                        variant="contained"
                        color={customer.isBlocked ? 'success' : 'error'}
                        onClick={() => onToggleBlock(customer)}
                        sx={{
                            textTransform: 'none',
                            borderRadius: '10px',
                            fontWeight: 600,
                        }}
                    >
                        {customer.isBlocked ? 'Unblock' : 'Block'}
                    </Button>
                </div>
            </td>
        </tr>
    );
};

export default CustomerTableRow;
