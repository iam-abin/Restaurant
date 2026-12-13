import React, { useState } from 'react';
import { Button, FormControlLabel, Switch, TextField } from '@mui/material';
import { updateCustomerAdminApi } from '../../api/apiMethods';
import { ICustomerAdminItem } from '../../types';
import { hotToastMessage, IDetectedLocation } from '../../utils';
import DetectLocationButton from '../common/DetectLocationButton';

interface ICustomerProfileFormTabProps {
    customer: ICustomerAdminItem;
    onUpdated: (updated: ICustomerAdminItem) => void;
}

const CustomerProfileFormTab: React.FC<ICustomerProfileFormTabProps> = ({ customer, onUpdated }) => {
    const [name, setName] = useState<string>(customer.name || '');
    const [phone, setPhone] = useState<string>(customer.phone ? String(customer.phone) : '');
    const [isVerified, setIsVerified] = useState<boolean>(Boolean(customer.isVerified));
    const [address, setAddress] = useState<string>(customer.address?.address || '');
    const [city, setCity] = useState<string>(customer.address?.city || '');
    const [country, setCountry] = useState<string>(customer.address?.country || '');
    const [isSaving, setIsSaving] = useState<boolean>(false);

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (!name.trim()) {
            hotToastMessage('Customer name is required', 'error');
            return;
        }
        if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
            hotToastMessage('Phone number must be 10 digits', 'error');
            return;
        }
        setIsSaving(true);
        try {
            const res = await updateCustomerAdminApi(customer._id, {
                name: name.trim(),
                isVerified,
                ...(phone.trim() ? { phone: phone.trim() } : {}),
                ...(address.trim() ? { address: address.trim() } : {}),
                ...(city.trim() ? { city: city.trim() } : {}),
                ...(country.trim() ? { country: country.trim() } : {}),
            });
            if (res.data) {
                onUpdated(res.data);
            }
            hotToastMessage(res.message || 'Customer profile updated successfully', 'success');
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to update customer', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4"
        >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <TextField
                    fullWidth
                    required
                    size="small"
                    label="Customer Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
                <TextField
                    fullWidth
                    size="small"
                    label="Phone (10 digits)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs font-semibold text-slate-700">Customer Location</span>
                <DetectLocationButton
                    disabled={isSaving}
                    onDetected={(location: IDetectedLocation) => {
                        if (location.address) setAddress(location.address);
                        if (location.city) setCity(location.city);
                        if (location.country) setCountry(location.country);
                    }}
                />
            </div>

            <TextField
                fullWidth
                size="small"
                label="Street Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <TextField
                    fullWidth
                    size="small"
                    label="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                />
                <TextField
                    fullWidth
                    size="small"
                    label="Country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                />
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <FormControlLabel
                    control={
                        <Switch checked={isVerified} onChange={(e) => setIsVerified(e.target.checked)} />
                    }
                    label={
                        <span className="text-xs font-semibold text-slate-700">Email Verified Account</span>
                    }
                />

                <Button
                    type="submit"
                    variant="contained"
                    disabled={isSaving}
                    sx={{
                        backgroundColor: '#4f46e5',
                        '&:hover': { backgroundColor: '#4338ca' },
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '10px',
                        px: 3,
                    }}
                >
                    {isSaving ? 'Saving...' : 'Save Customer'}
                </Button>
            </div>
        </form>
    );
};

export default CustomerProfileFormTab;
