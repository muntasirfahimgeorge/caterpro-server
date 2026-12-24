import { getDatabase } from "../../config/database.js";

const db = () => getDatabase();

const cleanText = (value, maxLength) => {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
};

const getProfileData = async (userId) => {
  const [user, managerProfile] = await Promise.all([
    db().collection("user").findOne(
      { id: userId },
      {
        projection: {
          _id: 0,
          id: 1,
          name: 1,
          email: 1,
          image: 1,
          role: 1,
          phone: 1,
          address: 1,
          createdAt: 1,
        },
      }
    ),
    db().collection("managerProfiles").findOne(
      { userId },
      {
        projection: {
          _id: 0,
          businessName: 1,
          phone: 1,
          address: 1,
        },
      }
    ),
  ]);

  if (!user) return null;

  return {
    ...user,
    phone: user.phone || managerProfile?.phone || "",
    address: user.address || managerProfile?.address || "",
    businessName: managerProfile?.businessName || "",
    businessAddress: managerProfile?.address || "",
  };
};

export const getMyProfile = async (req, res, next) => {
  try {
    const profile = await getProfileData(req.user.id);

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "User profile not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (error) {
    next(error);
  }
};

export const updateMyProfile = async (req, res, next) => {
  try {
    const { name, image, phone, address, businessName, businessAddress } =
      req.body || {};

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length < 2 ||
      name.trim().length > 80
    ) {
      return res.status(400).json({
        success: false,
        message: "Name must contain between 2 and 80 characters.",
      });
    }

    if (
      image !== undefined &&
      image !== null &&
      typeof image !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid profile image.",
      });
    }

    const normalizedImage = cleanText(image, 1000);

    if (
      normalizedImage &&
      !/^https?:\/\/\S+$/i.test(normalizedImage)
    ) {
      return res.status(400).json({
        success: false,
        message: "Profile image must be a valid HTTP or HTTPS URL.",
      });
    }

    const normalizedPhone = cleanText(phone, 25);
    const normalizedAddress = cleanText(address, 300);

    if (
      (phone !== undefined && typeof phone !== "string") ||
      (address !== undefined && typeof address !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid phone number or address.",
      });
    }

    if (req.user.role === "manager") {
      if (
        (businessName !== undefined &&
          typeof businessName !== "string") ||
        (businessAddress !== undefined &&
          typeof businessAddress !== "string")
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid business information.",
        });
      }

      if (cleanText(businessName, 100).length < 2) {
        return res.status(400).json({
          success: false,
          message: "Business name must contain at least 2 characters.",
        });
      }
    }

    const now = new Date();

    const userUpdate = {
      name: name.trim(),
      phone: normalizedPhone,
      address: normalizedAddress,
      updatedAt: now,
    };

    if (image !== undefined) {
      userUpdate.image = normalizedImage || null;
    }

    const userResult = await db().collection("user").updateOne(
      { id: req.user.id },
      { $set: userUpdate }
    );

    if (userResult.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    if (req.user.role === "manager") {
      await db().collection("managerProfiles").updateOne(
        { userId: req.user.id },
        {
          $set: {
            businessName: cleanText(businessName, 100),
            phone: normalizedPhone,
            address: cleanText(businessAddress, 300),
            updatedAt: now,
          },
          $setOnInsert: {
            userId: req.user.id,
            createdAt: now,
          },
        },
        { upsert: true }
      );
    }

    const profile = await getProfileData(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data: profile,
    });
  } catch (error) {
    next(error);
  }
};