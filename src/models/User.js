const mongoose = require('mongoose');
const { Schema } = mongoose;

const tokensSchema = new Schema({
  accessToken: String,
  refreshToken: String,
  expiresAt: Date
}, { _id: false });

const profileSchema = new Schema({
  name: String,
  age: Number,
  location: String,
  bio: String,
  purpose: { type: String, enum: ['friends', 'dating', 'both'], default: 'friends' },
  favoriteArtists: [String],
  favoriteTracks: [String],
  favoriteAlbums: [String],
  favoriteGenres: [String]
}, { _id: false });

const artistMiniSchema = new Schema({ id: String, name: String, genres: [String] }, { _id: false });
const trackMiniSchema = new Schema({ id: String, name: String, artists: [String] }, { _id: false });

const userSchema = new Schema({
  spotifyId: { type: String, required: true, unique: true },
  displayName: String,
  email: { type: String, index: true },
  spotifyTokens: tokensSchema,
  profile: profileSchema,
  followers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  following: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  topArtists: [artistMiniSchema],
  topTracks: [trackMiniSchema],
  genres: [String],
  audioFeatures: Schema.Types.Mixed
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
