const mongoose = require("mongoose");

const connectDB = async () => {
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000
  });

  // Printing host + database name makes it obvious which database the API is
  // really using. This prevents the "wrong database" confusion.
  console.log(
    `MongoDB Connected: ${mongoose.connection.host}/${mongoose.connection.name}`
  );
};

module.exports = connectDB;
