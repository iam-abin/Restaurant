import { createAsyncThunk } from '@reduxjs/toolkit';
import { IAdminDashboardCard, IAdminDashboardGraph, IAdminReportQuery, Year } from '../../types';
import { getAdminDashboardCardApi, getAdminDashboardGraphApi } from '../../api/apiMethods';

export const fetchAdminDashboardCard = createAsyncThunk<
    IAdminDashboardCard,
    IAdminReportQuery | undefined,
    { rejectValue: string }
>('AdminDashboard/fetchAdminDashboardCard', async (query, { rejectWithValue }) => {
    try {
        const response = await getAdminDashboardCardApi(query);
        return response.data as IAdminDashboardCard;
    } catch (error: unknown) {
        return rejectWithValue((error as Error).message);
    }
});

export const fetchAdminDashboardGraph = createAsyncThunk<
    IAdminDashboardGraph,
    IAdminReportQuery | Year,
    { rejectValue: string }
>('AdminDashboard/fetchAdminDashboardGraph', async (arg, { rejectWithValue }) => {
    try {
        const query: IAdminReportQuery = 'period' in arg ? arg : { period: 'year', year: arg.year };
        const response = await getAdminDashboardGraphApi(query);
        return response.data as IAdminDashboardGraph;
    } catch (error: unknown) {
        return rejectWithValue((error as Error).message);
    }
});
