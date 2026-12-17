import { createSlice } from '@reduxjs/toolkit';
import { addAsyncThunkCases } from '../../utils';
import { IRestaurantOrder } from '../../types';
import { fetchRestaurantOrders } from '../thunk/orderThunk';

interface IOrderSlice {
    restaurantOrdersList: IRestaurantOrder[] | [];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}

const initialState: IOrderSlice = {
    restaurantOrdersList: [],
    status: 'idle',
    error: null,
};

const orderSlice = createSlice({
    name: 'order-data',
    initialState,
    reducers: {
        clearOrder: (state) => {
            state.restaurantOrdersList = [];
        },
        clearRestaurantOrdersList: (state) => {
            state.restaurantOrdersList = [];
        },

        updateOrderStatus: (state, action) => {
            const { orderId, status } = action.payload;

            if (state.restaurantOrdersList) {
                state.restaurantOrdersList = state.restaurantOrdersList.map((order) => {
                    if (order._id === orderId) {
                        return {
                            ...order,
                            status,
                        };
                    }
                    return order;
                });
            }
        },

        markOrderCashCollected: (state, action) => {
            const { orderId, paidAt, cashPayerContact } = action.payload;
            if (state.restaurantOrdersList) {
                state.restaurantOrdersList = state.restaurantOrdersList.map((order) => {
                    if (order._id === orderId) {
                        return {
                            ...order,
                            paymentStatus: 'paid',
                            paidAt,
                            cashPayerContact,
                        };
                    }
                    return order;
                });
            }
        },

        prependRestaurantOrder: (state, action) => {
            const created = action.payload as IRestaurantOrder;
            if (!created?._id) return;
            state.restaurantOrdersList = [
                created,
                ...(state.restaurantOrdersList ?? []).filter((o) => o._id !== created._id),
            ];
        },
    },
    extraReducers: (builder) => {
        addAsyncThunkCases(
            builder,
            fetchRestaurantOrders,
            (state, action) => {
                state.status = 'succeeded';
                state.restaurantOrdersList = action.payload;
            },
            (state) => {
                state.restaurantOrdersList = [];
            },
        );
    },
});

export const {
    clearRestaurantOrdersList,
    updateOrderStatus,
    markOrderCashCollected,
    prependRestaurantOrder,
} = orderSlice.actions;
export default orderSlice.reducer;
