import { createSlice } from '@reduxjs/toolkit';
import { addAsyncThunkCases } from '../../utils';
import { changeCartItemQuantity, fetchCartItems, removeCartItem, removeCartItems } from '../thunk/cartThunk';
import { ICart, ICartSummary } from '../../types';

interface ICartSlice {
    cartData: ICart[];
    cartSummary: ICartSummary | null;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}

const initialState: ICartSlice = {
    cartData: [],
    cartSummary: null,
    status: 'idle',
    error: null,
};

const cartSlice = createSlice({
    name: 'cart-data',
    initialState,
    reducers: {
        clearCart: (state) => {
            state.cartData = [];
            state.cartSummary = null;
        },
    },
    extraReducers: (builder) => {
        addAsyncThunkCases(
            builder,
            fetchCartItems,
            (state, action) => {
                state.status = 'succeeded';
                state.cartData = action.payload.cartItems;
                state.cartSummary = action.payload.summary;
            },
            (state) => {
                state.cartData = [];
                state.cartSummary = null;
            },
        );

        addAsyncThunkCases(builder, changeCartItemQuantity, (state, action) => {
            state.status = 'succeeded';
            state.cartData = state.cartData.map((item: ICart) =>
                item._id === action.payload.cartItemId
                    ? { ...item, quantity: action.payload.quantity }
                    : item,
            );
        });

        addAsyncThunkCases(builder, removeCartItem, (state, action) => {
            state.status = 'succeeded';
            state.cartData = state.cartData.filter((item: ICart) => item._id !== action.payload);
        });

        addAsyncThunkCases(builder, removeCartItems, (state) => {
            state.status = 'succeeded';
            state.cartData = [];
            state.cartSummary = null;
        });
    },
});

export const { clearCart } = cartSlice.actions;

export default cartSlice.reducer;
