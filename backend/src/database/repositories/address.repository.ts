import { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { AddressModel, IAddressDocument } from '../models';
import { IAddress } from '../../types';

@singleton()
export class AddressRepository {
    createAddress = async (
        data: Pick<IAddress, 'address' | 'city' | 'country' | 'userId'>,
        session?: ClientSession,
    ): Promise<IAddressDocument> => {
        const docs = await AddressModel.create([data], { session });
        return docs[0];
    };

    findAddressByUserId = async (
        userId: string,
        session?: ClientSession | null,
    ): Promise<IAddressDocument | null> => {
        return await AddressModel.findOne({ userId }).session(session!).lean<IAddressDocument | null>();
    };

    updateAddress = async (
        userId: string,
        updateData: Partial<IAddress>,
        session?: ClientSession,
    ): Promise<IAddressDocument | null> => {
        return await AddressModel.findOneAndUpdate({ userId }, updateData, {
            session,
            upsert: true,
            new: true,
        });
    };

    updateAddressById = async (
        addressId: string,
        updateData: Partial<Pick<IAddress, 'address' | 'city' | 'country'>>,
        session?: ClientSession,
    ): Promise<IAddressDocument | null> => {
        return await AddressModel.findByIdAndUpdate(addressId, updateData, {
            session,
            new: true,
        });
    };
}
