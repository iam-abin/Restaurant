import React, { useState } from 'react';
import { Button, FormControlLabel, Switch, TextField } from '@mui/material';
import { updateCustomerAdminApi } from '../../api/apiMethods';
import { ICustomerAdminItem } from '../../types';
import { hotToastMessage, IDetectedLocation } from '../../utils';
import { CustomerAdminFormSchema, customerAdminSchema, validateWithSchema } from '../../schema';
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
    const [errors, setErrors] = useState<Partial<Record<keyof CustomerAdminFormSchema, string>>>({});
    const [isSaving, setIsSaving] = useState<boolean>(false);

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        setErrors({});

        const validation = validateWithSchema(customerAdminSchema, {
            name,
            phone,
            isVerified,
            address,
            city,
            country,
        });
        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof CustomerAdminFormSchema, string>>);
            return;
        }

        const data = validation.data;
        setIsSaving(true);
        try {
            const res = await updateCustomerAdminApi(customer._id, {
                name: data.name,
                isVerified: data.isVerified,
                ...(data.phone ? { phone: data.phone } : {}),
                ...(data.address ? { address: data.address } : {}),
                ...(data.city ? { city: data.city } : {}),
                ...(data.country ? { country: data.country } : {}),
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
            noValidate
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
                    error={!!errors.name}
                    helperText={errors.name}
                    onChange={(e) => {
                        setName(e.target.value);
                        if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                />
                <TextField
                    fullWidth
                    size="small"
                    label="Phone (10 digits)"
                    value={phone}
                    error={!!errors.phone}
                    helperText={errors.phone}
                    onChange={(e) => {
                        setPhone(e.target.value);
                        if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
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
                error={!!errors.address}
                helperText={errors.address}
                onChange={(e) => {
                    setAddress(e.target.value);
                    if (errors.address) setErrors((prev) => ({ ...prev, address: undefined }));
                }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <TextField
                    fullWidth
                    size="small"
                    label="City"
                    value={city}
                    error={!!errors.city}
                    helperText={errors.city}
                    onChange={(e) => {
                        setCity(e.target.value);
                        if (errors.city) setErrors((prev) => ({ ...prev, city: undefined }));
                    }}
                />
                <TextField
                    fullWidth
                    size="small"
                    label="Country"
                    value={country}
                    error={!!errors.country}
                    helperText={errors.country}
                    onChange={(e) => {
                        setCountry(e.target.value);
                        if (errors.country) setErrors((prev) => ({ ...prev, country: undefined }));
                    }}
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
