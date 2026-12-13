import { useMemo, useState } from 'react';
import { Alert, Switch, TextField, InputAdornment } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import { IPermissionItem, IRoleWithPermissions, UserRole } from '../../types';

interface IRolePermissionsPanelProps {
    rolesData: IRoleWithPermissions[];
    groupedPermissions: [string, IPermissionItem[]][];
    selectedRoleName: string;
    onSelectRole: (roleName: string) => void;
    updatingKey: string | null;
    onTogglePermission: (permissionName: string, currentlyEnabled: boolean) => Promise<void>;
}

const RolePermissionsPanel: React.FC<IRolePermissionsPanelProps> = ({
    rolesData,
    groupedPermissions,
    selectedRoleName,
    onSelectRole,
    updatingKey,
    onTogglePermission,
}) => {
    const [permSearch, setPermSearch] = useState<string>('');

    const selectedRoleEntry = useMemo(
        () => rolesData.find((entry) => entry.role.name === selectedRoleName) ?? null,
        [rolesData, selectedRoleName],
    );

    const filteredGroups = useMemo(() => {
        const query = permSearch.trim().toLowerCase();
        if (!query) return groupedPermissions;
        return groupedPermissions
            .map(([resource, perms]): [string, IPermissionItem[]] => [
                resource,
                perms.filter(
                    (perm) =>
                        perm.name.toLowerCase().includes(query) ||
                        (perm.description ?? '').toLowerCase().includes(query) ||
                        resource.toLowerCase().includes(query),
                ),
            ])
            .filter(([, perms]) => perms.length > 0);
    }, [groupedPermissions, permSearch]);

    const isSuperAdminRoleSelected = selectedRoleName === UserRole.SUPER_ADMIN;

    return (
        <div className="space-y-5">
            {/* Role Selector Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {rolesData.map(({ role, permissions }) => {
                    const isSelected = selectedRoleName === role.name;
                    return (
                        <button
                            key={role._id}
                            type="button"
                            onClick={() => onSelectRole(role.name)}
                            className={`text-left p-3.5 rounded-2xl border transition-all ${
                                isSelected
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                                    : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold tracking-tight truncate">{role.name}</span>
                                <VerifiedUserOutlinedIcon
                                    sx={{ fontSize: 15 }}
                                    className={isSelected ? 'text-indigo-200' : 'text-slate-400'}
                                />
                            </div>
                            <p
                                className={`text-[11px] mt-1.5 font-medium ${
                                    isSelected ? 'text-indigo-100' : 'text-slate-500'
                                }`}
                            >
                                {permissions.length} permission{permissions.length === 1 ? '' : 's'}
                            </p>
                        </button>
                    );
                })}
            </div>

            {/* Role Header & Permission Filter */}
            {selectedRoleEntry && (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h3 className="text-lg font-bold text-slate-900">
                                Role: <span className="text-indigo-600">{selectedRoleEntry.role.name}</span>
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                {selectedRoleEntry.permissions.length} enabled
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {selectedRoleEntry.role.description || 'System RBAC role definition'}
                        </p>
                    </div>

                    <TextField
                        size="small"
                        placeholder="Filter permissions..."
                        value={permSearch}
                        onChange={(e) => setPermSearch(e.target.value)}
                        sx={{ minWidth: 250 }}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon fontSize="small" className="text-slate-400" />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />
                </div>
            )}

            {isSuperAdminRoleSelected && (
                <Alert
                    severity="info"
                    icon={<LockOutlinedIcon fontSize="inherit" />}
                    sx={{ borderRadius: '14px' }}
                >
                    <strong>superAdmin</strong> retains all system permissions and cannot have access revoked.
                </Alert>
            )}

            {/* Permission Matrix Cards */}
            {filteredGroups.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                    No permissions match &ldquo;{permSearch}&rdquo;.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredGroups.map(([resource, perms]) => (
                        <div
                            key={resource}
                            className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col"
                        >
                            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                    {resource.replace(/_/g, ' ')}
                                </h4>
                                <span className="text-[11px] font-semibold text-slate-400">
                                    {perms.length} rule{perms.length === 1 ? '' : 's'}
                                </span>
                            </div>

                            <div className="divide-y divide-slate-100">
                                {perms.map((perm) => {
                                    const enabled =
                                        selectedRoleEntry?.permissions.includes(perm.name) ?? false;
                                    const busy = updatingKey === `role:${selectedRoleName}:${perm.name}`;
                                    return (
                                        <div
                                            key={perm._id}
                                            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                                        >
                                            <div className="min-w-0">
                                                <p className="font-mono text-xs sm:text-sm font-semibold text-slate-800 truncate">
                                                    {perm.name}
                                                </p>
                                                {perm.description && (
                                                    <p className="text-xs text-slate-500 mt-0.5">
                                                        {perm.description}
                                                    </p>
                                                )}
                                            </div>
                                            <Switch
                                                size="small"
                                                color="primary"
                                                checked={enabled}
                                                disabled={busy || (isSuperAdminRoleSelected && enabled)}
                                                onChange={() => onTogglePermission(perm.name, enabled)}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default RolePermissionsPanel;
