import mongoose, { Document, Schema, Types } from 'mongoose';
import { COMPANY_USER_ROLES, ICompanyUser } from '../../types';
import { generateHashedPassword, omitDocFields } from '../../utils';

export interface ICompanyUserDocument
    extends Document,
        Omit<ICompanyUser, '_id' | 'roleId' | 'branchId' | 'createdBy'> {
    _id: Types.ObjectId;
    roleId?: Types.ObjectId;
    branchId?: Types.ObjectId;
    createdBy?: Types.ObjectId;
}

const companyUserSchema = new Schema<ICompanyUserDocument>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        phone: {
            type: Number,
            trim: true,
        },
        password: {
            type: String,
            required: true,
        },
        role: {
            type: String,
            required: true,
            enum: COMPANY_USER_ROLES,
            index: true,
        },
        roleId: {
            type: Schema.Types.ObjectId,
            ref: 'Role',
            index: true,
        },
        branchId: {
            type: Schema.Types.ObjectId,
            ref: 'Restaurant',
            index: true,
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
        },
        isVerified: {
            type: Boolean,
            required: true,
            default: true,
        },
        isBlocked: {
            type: Boolean,
            required: true,
            default: false,
        },
    },
    {
        timestamps: true,
        collection: 'company_users',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

companyUserSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    try {
        if (!this.password) return next();
        const hashedPassword: string = await generateHashedPassword(this.password);
        this.password = hashedPassword;
        next();
    } catch (error: unknown) {
        next(error as Error);
    }
});

companyUserSchema.pre('findOneAndUpdate', async function (next) {
    const update = this.getUpdate() as Record<string, unknown> | undefined;
    if (!update) return next();

    delete update.email;
    if (update.$set && typeof update.$set === 'object') {
        delete (update.$set as Record<string, unknown>).email;
    }

    const rawPassword =
        (update.password as string | undefined) ??
        ((update.$set as Record<string, unknown> | undefined)?.password as string | undefined);
    if (!rawPassword) return next();

    try {
        const hashedPassword: string = await generateHashedPassword(rawPassword);
        if (update.password) {
            update.password = hashedPassword;
        }
        if (
            update.$set &&
            typeof update.$set === 'object' &&
            (update.$set as Record<string, unknown>).password
        ) {
            (update.$set as Record<string, unknown>).password = hashedPassword;
        }
        this.setUpdate(update);
        next();
    } catch (error: unknown) {
        next(error as Error);
    }
});

export const CompanyUserModel = mongoose.model<ICompanyUserDocument>('CompanyUser', companyUserSchema);
