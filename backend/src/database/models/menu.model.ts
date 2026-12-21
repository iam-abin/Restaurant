import mongoose, { Document, Schema, Types } from 'mongoose';
import { IMenu } from '../../types';
import { omitDocFields } from '../../utils';
import { MIN_MENU_PRICE } from '../../validations/validation-limits';
import { IRestaurantDocument } from './restaurant.model';

export interface IMenuDocument
    extends Document,
        Omit<IMenu, 'restaurantId' | 'cuisine' | 'cuisineId' | 'categoryId' | 'subCategoryId' | 'createdBy'> {
    _id: Types.ObjectId;
    restaurantId?: Types.ObjectId | IRestaurantDocument | null;
    cuisineId: Types.ObjectId;
    categoryId?: Types.ObjectId | null;
    subCategoryId?: Types.ObjectId | null;
    createdBy?: Types.ObjectId;
    isGlobal: boolean;
    isClosed: boolean;
}

const menuSchema = new Schema<IMenuDocument>(
    {
        name: {
            type: String,
            required: true,
        },
        description: {
            type: String,
            required: true,
        },
        price: {
            type: Number,
            required: true,
            min: [MIN_MENU_PRICE, 'Price cannot be less than zero'],
        },
        salePrice: {
            type: Number,
            min: [MIN_MENU_PRICE, 'Price cannot be less than zero'],
            validate: {
                validator: function (value: number) {
                    return value <= this.price;
                },
                message: 'Sale price must be less than or equal to the original price',
            },
        },
        imageUrl: {
            type: String,
            required: true,
        },
        restaurantId: {
            type: Schema.Types.ObjectId,
            ref: 'Restaurant',
            required: false,
            index: true,
        },
        isGlobal: {
            type: Boolean,
            required: true,
            default: false,
            index: true,
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
        },
        cuisineId: {
            type: Schema.Types.ObjectId,
            ref: 'Cuisine',
            required: true,
            index: true,
        },
        categoryId: {
            type: Schema.Types.ObjectId,
            ref: 'Category',
            required: false,
            index: true,
        },
        subCategoryId: {
            type: Schema.Types.ObjectId,
            ref: 'Category',
            required: false,
            index: true,
        },
        featured: {
            type: Boolean,
            required: true,
            default: false,
        },
        isClosed: {
            type: Boolean,
            required: true,
            default: false,
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform: omitDocFields,
        },
    },
);

export const MenuModel = mongoose.model<IMenuDocument>('Menu', menuSchema);
