import { createSlice } from '@reduxjs/toolkit';
import { IAdminDashboardCard, IAdminDashboardGraph } from '../../types';
import { fetchAdminDashboardCard, fetchAdminDashboardGraph } from '../thunk/dashboardThunk';

type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface IAdminDashboardSlice {
    adminDashboardCardData: IAdminDashboardCard | null;
    adminDashboardGraphData: IAdminDashboardGraph | null;
    cardStatus: RequestStatus;
    cardError: string | null;
    graphStatus: RequestStatus;
    graphError: string | null;
}

const initialState: IAdminDashboardSlice = {
    adminDashboardCardData: null,
    adminDashboardGraphData: null,
    cardStatus: 'idle',
    cardError: null,
    graphStatus: 'idle',
    graphError: null,
};

const adminDashboardSlice = createSlice({
    name: 'admin-dashboard-data',
    initialState,
    reducers: {
        clearAdminDashboard: (state) => {
            state.adminDashboardCardData = null;
            state.adminDashboardGraphData = null;
            state.cardStatus = 'idle';
            state.cardError = null;
            state.graphStatus = 'idle';
            state.graphError = null;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchAdminDashboardCard.pending, (state) => {
                state.cardStatus = 'loading';
                state.cardError = null;
            })
            .addCase(fetchAdminDashboardCard.fulfilled, (state, action) => {
                state.cardStatus = 'succeeded';
                state.cardError = null;
                state.adminDashboardCardData = action.payload;
            })
            .addCase(fetchAdminDashboardCard.rejected, (state, action) => {
                state.cardStatus = 'failed';
                state.cardError = action.payload || 'Something went wrong';
                state.adminDashboardCardData = null;
            })
            .addCase(fetchAdminDashboardGraph.pending, (state) => {
                state.graphStatus = 'loading';
                state.graphError = null;
            })
            .addCase(fetchAdminDashboardGraph.fulfilled, (state, action) => {
                state.graphStatus = 'succeeded';
                state.graphError = null;
                state.adminDashboardGraphData = action.payload;
            })
            .addCase(fetchAdminDashboardGraph.rejected, (state, action) => {
                state.graphStatus = 'failed';
                state.graphError = action.payload || 'Something went wrong';
                state.adminDashboardGraphData = null;
            });
    },
});

export const { clearAdminDashboard } = adminDashboardSlice.actions;
export default adminDashboardSlice.reducer;
