/* Satya · स्थान · city atlas with real time-zone and DST handling (UMD, pure)
 *
 * The most common silent error in astrology apps: a birth time entered in local
 * clock time for a date when that zone was on daylight saving. Satya stores a
 * zone, computes the offset *for that birth date*, and shows what it applied.
 *
 * The DST rules are the statutory ones, encoded rather than guessed:
 *   EU/UK    last Sunday of March 01:00 UTC → last Sunday of October 01:00 UTC
 *   US/Canada  2007+: 2nd Sunday of March → 1st Sunday of November (local 02:00)
 *              earlier: 1st Sunday of April → last Sunday of October
 *   Australia 1st Sunday of October → 1st Sunday of April (NSW, VIC, TAS, SA, ACT)
 *   New Zealand last Sunday of September → 1st Sunday of April
 * India has had no DST since 1945 and a single zone, so IST is constant — which
 * is why most Indian charts are safe and every chart born abroad may not be.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory(root, isNode);
  if (isNode) module.exports = api;
  else root.SatyaPlaces = api;
})(typeof self !== 'undefined' ? self : this, function (root, isNode) {
  'use strict';

  const HOUR = 3600000;

  /** [name, latitude, longitude, zoneId] — curated places, India first. */
  const CURATED = [
    // Odisha (the user's own region, and the deepest coverage on purpose)
    ['Bhubaneswar', 20.2961, 85.8245, 'Asia/Kolkata'],
    ['Cuttack', 20.4625, 85.8830, 'Asia/Kolkata'],
    ['Keonjhar', 21.6289, 85.5813, 'Asia/Kolkata'],
    ['Rourkela', 22.2604, 84.8536, 'Asia/Kolkata'],
    ['Sambalpur', 21.4669, 83.9812, 'Asia/Kolkata'],
    ['Puri', 19.8135, 85.8312, 'Asia/Kolkata'],
    ['Balasore', 21.4934, 86.9335, 'Asia/Kolkata'],
    ['Berhampur', 19.3150, 84.7941, 'Asia/Kolkata'],
    ['Angul', 20.8400, 85.1019, 'Asia/Kolkata'],
    ['Baripada', 21.9333, 86.7333, 'Asia/Kolkata'],
    ['Jajpur', 20.8500, 86.3300, 'Asia/Kolkata'],
    ['Kendrapara', 20.5000, 86.4200, 'Asia/Kolkata'],
    ['Bhadrak', 21.0500, 86.5000, 'Asia/Kolkata'],
    ['Jagatsinghpur', 20.2600, 86.1700, 'Asia/Kolkata'],
    ['Nayagarh', 20.1300, 85.1000, 'Asia/Kolkata'],
    ['Khurda', 20.1800, 85.6200, 'Asia/Kolkata'],
    ['Dhenkanal', 20.6700, 85.6000, 'Asia/Kolkata'],
    ['Jharsuguda', 21.8500, 84.0300, 'Asia/Kolkata'],
    ['Bargarh', 21.3300, 83.6200, 'Asia/Kolkata'],
    ['Sundargarh', 22.1200, 84.0300, 'Asia/Kolkata'],
    ['Bhawanipatna', 20.0800, 83.1800, 'Asia/Kolkata'],
    ['Balangir', 20.7200, 83.4900, 'Asia/Kolkata'],
    ['Sonepur', 20.8300, 83.9200, 'Asia/Kolkata'],
    ['Boudh', 20.8400, 84.3200, 'Asia/Kolkata'],
    ['Phulbani', 20.4700, 84.2300, 'Asia/Kolkata'],
    ['Rayagada', 19.1700, 83.4200, 'Asia/Kolkata'],
    ['Koraput', 18.8100, 82.7100, 'Asia/Kolkata'],
    ['Jeypore', 18.8600, 82.5700, 'Asia/Kolkata'],
    ['Nabarangpur', 19.2300, 82.5500, 'Asia/Kolkata'],
    ['Malkangiri', 18.3500, 81.9000, 'Asia/Kolkata'],
    ['Paralakhemundi', 18.7800, 84.0900, 'Asia/Kolkata'],
    ['Titlagarh', 20.2800, 83.1500, 'Asia/Kolkata'],
    ['Khariar', 20.2800, 82.7700, 'Asia/Kolkata'],
    ['Birmaharajpur', 20.1900, 83.8100, 'Asia/Kolkata'],
    // India
    ['Delhi', 28.6139, 77.2090, 'Asia/Kolkata'],
    ['Mumbai', 19.0760, 72.8777, 'Asia/Kolkata'],
    ['Bengaluru', 12.9716, 77.5946, 'Asia/Kolkata'],
    ['Chennai', 13.0827, 80.2707, 'Asia/Kolkata'],
    ['Kolkata', 22.5726, 88.3639, 'Asia/Kolkata'],
    ['Hyderabad', 17.3850, 78.4867, 'Asia/Kolkata'],
    ['Pune', 18.5204, 73.8567, 'Asia/Kolkata'],
    ['Jaipur', 26.9124, 75.7873, 'Asia/Kolkata'],
    ['Ahmedabad', 23.0225, 72.5714, 'Asia/Kolkata'],
    ['Lucknow', 26.8467, 80.9462, 'Asia/Kolkata'],
    ['Kanpur', 26.4499, 80.3319, 'Asia/Kolkata'],
    ['Nagpur', 21.1458, 79.0882, 'Asia/Kolkata'],
    ['Indore', 22.7196, 75.8577, 'Asia/Kolkata'],
    ['Bhopal', 23.2599, 77.4126, 'Asia/Kolkata'],
    ['Patna', 25.5941, 85.1376, 'Asia/Kolkata'],
    ['Ranchi', 23.3441, 85.3096, 'Asia/Kolkata'],
    ['Guwahati', 26.1445, 91.7362, 'Asia/Kolkata'],
    ['Varanasi', 25.3176, 82.9739, 'Asia/Kolkata'],
    ['Prayagraj', 25.4358, 81.8463, 'Asia/Kolkata'],
    ['Agra', 27.1767, 78.0081, 'Asia/Kolkata'],
    ['Amritsar', 31.6340, 74.8723, 'Asia/Kolkata'],
    ['Chandigarh', 30.7333, 76.7794, 'Asia/Kolkata'],
    ['Dehradun', 30.3165, 78.0322, 'Asia/Kolkata'],
    ['Shimla', 31.1048, 77.1734, 'Asia/Kolkata'],
    ['Jammu', 32.7266, 74.8570, 'Asia/Kolkata'],
    ['Srinagar', 34.0837, 74.7973, 'Asia/Kolkata'],
    ['Raipur', 21.2514, 81.6296, 'Asia/Kolkata'],
    ['Jabalpur', 23.1815, 79.9864, 'Asia/Kolkata'],
    ['Surat', 21.1702, 72.8311, 'Asia/Kolkata'],
    ['Vadodara', 22.3072, 73.1812, 'Asia/Kolkata'],
    ['Rajkot', 22.3039, 70.8022, 'Asia/Kolkata'],
    ['Kochi', 9.9312, 76.2673, 'Asia/Kolkata'],
    ['Thiruvananthapuram', 8.5241, 76.9366, 'Asia/Kolkata'],
    ['Coimbatore', 11.0168, 76.9558, 'Asia/Kolkata'],
    ['Madurai', 9.9252, 78.1198, 'Asia/Kolkata'],
    ['Mysuru', 12.2958, 76.6394, 'Asia/Kolkata'],
    ['Visakhapatnam', 17.6868, 83.2185, 'Asia/Kolkata'],
    ['Vijayawada', 16.5062, 80.6480, 'Asia/Kolkata'],
    ['Tirupati', 13.6288, 79.4192, 'Asia/Kolkata'],
    ['Pondicherry', 11.9416, 79.8083, 'Asia/Kolkata'],
    ['Shillong', 25.5788, 91.8933, 'Asia/Kolkata'],
    ['Imphal', 24.8170, 93.9368, 'Asia/Kolkata'],
    ['Aizawl', 23.7271, 92.7176, 'Asia/Kolkata'],
    ['Agartala', 23.8315, 91.2868, 'Asia/Kolkata'],
    ['Itanagar', 27.0844, 93.6053, 'Asia/Kolkata'],
    ['Gangtok', 27.3389, 88.6065, 'Asia/Kolkata'],
    ['Panaji', 15.4909, 73.8278, 'Asia/Kolkata'],
    ['Port Blair', 11.6234, 92.7265, 'Asia/Kolkata'],
    ['Leh', 34.1526, 77.5771, 'Asia/Kolkata'],
    ['Gandhinagar', 23.2160, 72.6369, 'Asia/Kolkata'],
    ['Jamnagar', 22.4707, 70.0577, 'Asia/Kolkata'],
    ['Bhavnagar', 21.7645, 72.1519, 'Asia/Kolkata'],
    ['Junagadh', 21.5222, 70.4579, 'Asia/Kolkata'],
    ['Porbandar', 21.6417, 69.6000, 'Asia/Kolkata'],
    ['Valsad', 20.5900, 72.9300, 'Asia/Kolkata'],
    ['Navsari', 20.9467, 72.9520, 'Asia/Kolkata'],
    ['Anand', 22.5560, 72.9520, 'Asia/Kolkata'],
    ['Nadiad', 22.6910, 72.8630, 'Asia/Kolkata'],
    ['Morbi', 22.8170, 70.8330, 'Asia/Kolkata'],
    ['Surendranagar', 22.7300, 71.6500, 'Asia/Kolkata'],
    ['Mehsana', 23.5880, 72.3690, 'Asia/Kolkata'],
    ['Patan', 23.8490, 72.1260, 'Asia/Kolkata'],
    ['Bhuj', 23.2490, 69.6690, 'Asia/Kolkata'],
    ['Himmatnagar', 23.5970, 72.9600, 'Asia/Kolkata'],
    ['Palanpur', 24.1700, 72.4300, 'Asia/Kolkata'],
    ['Bharuch', 21.7050, 72.9950, 'Asia/Kolkata'],
    ['Ankleshwar', 21.6260, 73.0050, 'Asia/Kolkata'],
    ['Nashik', 19.9975, 73.7898, 'Asia/Kolkata'],
    ['Chhatrapati Sambhajinagar', 19.8762, 75.3432, 'Asia/Kolkata'],
    ['Solapur', 17.6599, 75.9063, 'Asia/Kolkata'],
    ['Kolhapur', 16.7050, 74.2433, 'Asia/Kolkata'],
    ['Amravati', 20.9374, 77.7796, 'Asia/Kolkata'],
    ['Nanded', 19.1600, 77.3200, 'Asia/Kolkata'],
    ['Sangli', 16.8524, 74.5820, 'Asia/Kolkata'],
    ['Satara', 17.6805, 73.9850, 'Asia/Kolkata'],
    ['Jalgaon', 21.0077, 75.5626, 'Asia/Kolkata'],
    ['Akola', 20.7000, 77.0000, 'Asia/Kolkata'],
    ['Latur', 18.3980, 76.5640, 'Asia/Kolkata'],
    ['Dhule', 20.9040, 74.7740, 'Asia/Kolkata'],
    ['Parbhani', 19.2670, 76.7740, 'Asia/Kolkata'],
    ['Thane', 19.2183, 72.9781, 'Asia/Kolkata'],
    ['Panvel', 18.9890, 73.1170, 'Asia/Kolkata'],
    ['Malegaon', 20.5500, 74.5300, 'Asia/Kolkata'],
    ['Ichalkaranji', 16.7000, 74.4600, 'Asia/Kolkata'],
    ['Salem', 11.6643, 78.1460, 'Asia/Kolkata'],
    ['Vellore', 12.9165, 79.1325, 'Asia/Kolkata'],
    ['Erode', 11.3410, 77.7172, 'Asia/Kolkata'],
    ['Tiruchirappalli', 10.7905, 78.7047, 'Asia/Kolkata'],
    ['Thanjavur', 10.7870, 79.1378, 'Asia/Kolkata'],
    ['Cuddalore', 11.7480, 79.7714, 'Asia/Kolkata'],
    ['Dindigul', 10.3670, 77.9800, 'Asia/Kolkata'],
    ['Karur', 10.9500, 78.0800, 'Asia/Kolkata'],
    ['Udhagamandalam', 11.4100, 76.6950, 'Asia/Kolkata'],
    ['Kanchipuram', 12.8342, 79.7036, 'Asia/Kolkata'],
    ['Hosur', 12.7350, 77.8380, 'Asia/Kolkata'],
    ['Tirunelveli', 8.7130, 77.7000, 'Asia/Kolkata'],
    ['Kanyakumari', 8.0880, 77.5385, 'Asia/Kolkata'],
    ['Kurnool', 15.8281, 78.0373, 'Asia/Kolkata'],
    ['Guntur', 16.3067, 80.4365, 'Asia/Kolkata'],
    ['Nellore', 14.4426, 79.9865, 'Asia/Kolkata'],
    ['Khammam', 17.2473, 80.1514, 'Asia/Kolkata'],
    ['Warangal', 17.9689, 79.5941, 'Asia/Kolkata'],
    ['Karimnagar', 18.4386, 79.1288, 'Asia/Kolkata'],
    ['Nizamabad', 18.6725, 78.0941, 'Asia/Kolkata'],
    ['Kadapa', 14.4674, 78.8241, 'Asia/Kolkata'],
    ['Anantapur', 14.6819, 77.6006, 'Asia/Kolkata'],
    ['Eluru', 16.7107, 81.0952, 'Asia/Kolkata'],
    ['Ongole', 15.5057, 80.0499, 'Asia/Kolkata'],
    ['Rajahmundry', 17.0005, 81.8040, 'Asia/Kolkata'],
    ['Vizianagaram', 18.1067, 83.3956, 'Asia/Kolkata'],
    ['Kakinada', 16.9891, 82.2475, 'Asia/Kolkata'],
    ['Hubballi', 15.3647, 75.1240, 'Asia/Kolkata'],
    ['Dharwad', 15.4589, 75.0078, 'Asia/Kolkata'],
    ['Mangaluru', 12.9149, 74.8560, 'Asia/Kolkata'],
    ['Belagavi', 15.8497, 74.4977, 'Asia/Kolkata'],
    ['Kalaburagi', 17.3297, 76.8343, 'Asia/Kolkata'],
    ['Ballari', 15.1394, 76.9214, 'Asia/Kolkata'],
    ['Davanagere', 14.4644, 75.9218, 'Asia/Kolkata'],
    ['Shivamogga', 13.9299, 75.5681, 'Asia/Kolkata'],
    ['Tumakuru', 13.3379, 77.1102, 'Asia/Kolkata'],
    ['Udupi', 13.3409, 74.7421, 'Asia/Kolkata'],
    ['Chikkamagaluru', 13.3153, 75.7754, 'Asia/Kolkata'],
    ['Kozhikode', 11.2588, 75.7804, 'Asia/Kolkata'],
    ['Thrissur', 10.5276, 76.2144, 'Asia/Kolkata'],
    ['Kollam', 8.8932, 76.6141, 'Asia/Kolkata'],
    ['Alappuzha', 9.4981, 76.3388, 'Asia/Kolkata'],
    ['Palakkad', 10.7867, 76.6548, 'Asia/Kolkata'],
    ['Kannur', 11.8745, 75.3704, 'Asia/Kolkata'],
    ['Kottayam', 9.5916, 76.5222, 'Asia/Kolkata'],
    ['Malappuram', 11.0510, 76.0711, 'Asia/Kolkata'],
    ['Howrah', 22.5958, 88.2636, 'Asia/Kolkata'],
    ['Durgapur', 23.5204, 87.3119, 'Asia/Kolkata'],
    ['Asansol', 23.6739, 86.9741, 'Asia/Kolkata'],
    ['Siliguri', 26.7271, 88.3958, 'Asia/Kolkata'],
    ['Darjeeling', 27.0410, 88.2620, 'Asia/Kolkata'],
    ['Kharagpur', 22.3460, 87.2320, 'Asia/Kolkata'],
    ['Bardhaman', 23.2340, 87.8610, 'Asia/Kolkata'],
    ['Malda', 25.0100, 88.1400, 'Asia/Kolkata'],
    ['Haldia', 22.0667, 88.0667, 'Asia/Kolkata'],
    ['Medinipur', 22.4300, 87.3200, 'Asia/Kolkata'],
    ['Meerut', 28.9845, 77.7064, 'Asia/Kolkata'],
    ['Ghaziabad', 28.6692, 77.4538, 'Asia/Kolkata'],
    ['Noida', 28.5355, 77.3910, 'Asia/Kolkata'],
    ['Aligarh', 27.8974, 78.0880, 'Asia/Kolkata'],
    ['Moradabad', 28.8389, 78.7768, 'Asia/Kolkata'],
    ['Bareilly', 28.3670, 79.4304, 'Asia/Kolkata'],
    ['Gorakhpur', 26.7606, 83.3732, 'Asia/Kolkata'],
    ['Mathura', 27.4924, 77.6737, 'Asia/Kolkata'],
    ['Rampur', 28.8000, 79.0300, 'Asia/Kolkata'],
    ['Saharanpur', 29.9670, 77.5510, 'Asia/Kolkata'],
    ['Muzaffarnagar', 29.4700, 77.7000, 'Asia/Kolkata'],
    ['Gaya', 24.7914, 85.0002, 'Asia/Kolkata'],
    ['Muzaffarpur', 26.1209, 85.3647, 'Asia/Kolkata'],
    ['Darbhanga', 26.1542, 85.8972, 'Asia/Kolkata'],
    ['Bhagalpur', 25.2425, 86.9724, 'Asia/Kolkata'],
    ['Purnea', 25.7771, 87.4753, 'Asia/Kolkata'],
    ['Arrah', 25.5560, 84.6640, 'Asia/Kolkata'],
    ['Begusarai', 25.4182, 86.1272, 'Asia/Kolkata'],
    ['Katihar', 25.5520, 87.5710, 'Asia/Kolkata'],
    ['Chhapra', 25.7790, 84.7500, 'Asia/Kolkata'],
    ['Hajipur', 25.6800, 85.2100, 'Asia/Kolkata'],
    ['Gwalior', 26.2183, 78.1828, 'Asia/Kolkata'],
    ['Sagar', 23.8388, 78.7378, 'Asia/Kolkata'],
    ['Ujjain', 23.1765, 75.7885, 'Asia/Kolkata'],
    ['Ratlam', 23.3315, 75.0366, 'Asia/Kolkata'],
    ['Satna', 24.5647, 80.8345, 'Asia/Kolkata'],
    ['Katni', 23.8330, 80.3930, 'Asia/Kolkata'],
    ['Rewa', 24.5300, 81.2900, 'Asia/Kolkata'],
    ['Jodhpur', 26.2389, 73.0243, 'Asia/Kolkata'],
    ['Udaipur', 24.5854, 73.7125, 'Asia/Kolkata'],
    ['Kota', 25.2138, 75.8648, 'Asia/Kolkata'],
    ['Bikaner', 28.0229, 73.3119, 'Asia/Kolkata'],
    ['Ajmer', 26.4499, 74.6399, 'Asia/Kolkata'],
    ['Bhilwara', 25.3464, 74.6362, 'Asia/Kolkata'],
    ['Alwar', 27.5660, 76.6100, 'Asia/Kolkata'],
    ['Bharatpur', 27.2170, 77.4900, 'Asia/Kolkata'],
    ['Sikar', 27.6090, 75.1390, 'Asia/Kolkata'],
    ['Hanumangarh', 29.5810, 74.3290, 'Asia/Kolkata'],
    ['Faridabad', 28.4089, 77.3178, 'Asia/Kolkata'],
    ['Gurugram', 28.4595, 77.0266, 'Asia/Kolkata'],
    ['Panipat', 29.3909, 76.9635, 'Asia/Kolkata'],
    ['Ambala', 30.3782, 76.7767, 'Asia/Kolkata'],
    ['Hisar', 29.1492, 75.7217, 'Asia/Kolkata'],
    ['Karnal', 29.6857, 76.9905, 'Asia/Kolkata'],
    ['Rohtak', 28.8955, 76.6066, 'Asia/Kolkata'],
    ['Sonipat', 28.9931, 77.0151, 'Asia/Kolkata'],
    ['Ludhiana', 30.9010, 75.8573, 'Asia/Kolkata'],
    ['Jalandhar', 31.3260, 75.5762, 'Asia/Kolkata'],
    ['Patiala', 30.3398, 76.3869, 'Asia/Kolkata'],
    ['Bathinda', 30.2110, 74.9455, 'Asia/Kolkata'],
    ['Hoshiarpur', 31.5140, 75.9110, 'Asia/Kolkata'],
    ['Pathankot', 32.2640, 75.6420, 'Asia/Kolkata'],
    ['Moga', 30.8160, 75.1740, 'Asia/Kolkata'],
    ['Bilaspur', 22.0797, 82.1391, 'Asia/Kolkata'],
    ['Durg', 21.1900, 81.2800, 'Asia/Kolkata'],
    ['Bhilai', 21.2100, 81.3800, 'Asia/Kolkata'],
    ['Raigarh', 21.9000, 83.4000, 'Asia/Kolkata'],
    ['Korba', 22.3600, 82.7500, 'Asia/Kolkata'],
    ['Jagdalpur', 19.0700, 82.0300, 'Asia/Kolkata'],
    ['Rajnandgaon', 21.1000, 81.0300, 'Asia/Kolkata'],
    ['Jamshedpur', 22.8046, 86.2029, 'Asia/Kolkata'],
    ['Bokaro Steel City', 23.6693, 86.1511, 'Asia/Kolkata'],
    ['Dhanbad', 23.7957, 86.4304, 'Asia/Kolkata'],
    ['Hazaribagh', 23.9920, 85.3630, 'Asia/Kolkata'],
    ['Deoghar', 24.4760, 86.6930, 'Asia/Kolkata'],
    ['Haridwar', 29.9457, 78.1642, 'Asia/Kolkata'],
    ['Roorkee', 28.8700, 77.8900, 'Asia/Kolkata'],
    ['Rudrapur', 28.9800, 79.4000, 'Asia/Kolkata'],
    ['Kashipur', 29.2100, 78.9600, 'Asia/Kolkata'],
    ['Haldwani', 29.2190, 79.5120, 'Asia/Kolkata'],
    ['Solan', 30.9060, 77.0950, 'Asia/Kolkata'],
    ['Palampur', 32.1100, 76.5300, 'Asia/Kolkata'],
    ['Dharamshala', 32.2190, 76.3230, 'Asia/Kolkata'],
    ['Mandi', 31.7080, 76.9320, 'Asia/Kolkata'],
    ['Kohima', 25.6750, 94.1100, 'Asia/Kolkata'],
    ['Pasighat', 28.0700, 95.3300, 'Asia/Kolkata'],
    ['Dibrugarh', 27.4728, 94.9120, 'Asia/Kolkata'],
    ['Jorhat', 26.7509, 94.2037, 'Asia/Kolkata'],
    ['Silchar', 24.8330, 92.7890, 'Asia/Kolkata'],
    ['Tawang', 27.5900, 91.8700, 'Asia/Kolkata'],
    ['Nainital', 29.3800, 79.4600, 'Asia/Kolkata'],
    ['Almora', 29.5970, 79.6590, 'Asia/Kolkata'],
    ['Rishikesh', 30.0870, 78.2680, 'Asia/Kolkata'],
    ['Diu', 20.7140, 70.9880, 'Asia/Kolkata'],
    ['Daman', 20.3970, 72.8330, 'Asia/Kolkata'],
    ['Silvassa', 20.1700, 73.0200, 'Asia/Kolkata'],
    // neighbours
    ['Kathmandu', 27.7172, 85.3240, 'Asia/Kathmandu'],
    ['Colombo', 6.9271, 79.8612, 'Asia/Colombo'],
    ['Dhaka', 23.8103, 90.4125, 'Asia/Dhaka'],
    ['Karachi', 24.8607, 67.0011, 'Asia/Karachi'],
    ['Lahore', 31.5204, 74.3587, 'Asia/Karachi'],
    ['Dubai', 25.2048, 55.2708, 'Asia/Dubai'],
    ['Muscat', 23.5880, 58.3829, 'Asia/Muscat'],
    ['Doha', 25.2854, 51.5310, 'Asia/Qatar'],
    ['Riyadh', 24.7136, 46.6753, 'Asia/Riyadh'],
    ['Kuwait City', 29.3759, 47.9774, 'Asia/Kuwait'],
    ['Singapore', 1.3521, 103.8198, 'Asia/Singapore'],
    ['Kuala Lumpur', 3.1390, 101.6869, 'Asia/Kuala_Lumpur'],
    ['Bangkok', 13.7563, 100.5018, 'Asia/Bangkok'],
    ['Hong Kong', 22.3193, 114.1694, 'Asia/Hong_Kong'],
    ['Tokyo', 35.6762, 139.6503, 'Asia/Tokyo'],
    ['Sydney', -33.8688, 151.2093, 'Australia/Sydney'],
    ['Melbourne', -37.8136, 144.9631, 'Australia/Melbourne'],
    ['Brisbane', -27.4698, 153.0251, 'Australia/Brisbane'],
    ['Perth', -31.9505, 115.8605, 'Australia/Perth'],
    ['Auckland', -36.8485, 174.7633, 'Pacific/Auckland'],
    // Europe / UK
    ['London', 51.5074, -0.1278, 'Europe/London'],
    ['Birmingham', 52.4862, -1.8904, 'Europe/London'],
    ['Manchester', 53.4808, -2.2426, 'Europe/London'],
    ['Dublin', 53.3498, -6.2603, 'Europe/Dublin'],
    ['Paris', 48.8566, 2.3522, 'Europe/Paris'],
    ['Berlin', 52.5200, 13.4050, 'Europe/Berlin'],
    ['Frankfurt', 50.1109, 8.6821, 'Europe/Berlin'],
    ['Amsterdam', 52.3676, 4.9041, 'Europe/Amsterdam'],
    ['Brussels', 50.8503, 4.3517, 'Europe/Brussels'],
    ['Rome', 41.9028, 12.4964, 'Europe/Rome'],
    ['Madrid', 40.4168, -3.7038, 'Europe/Madrid'],
    ['Lisbon', 38.7223, -9.1393, 'Europe/Lisbon'],
    ['Zurich', 47.3769, 8.5417, 'Europe/Zurich'],
    ['Stockholm', 59.3293, 18.0686, 'Europe/Stockholm'],
    ['Oslo', 59.9139, 10.7522, 'Europe/Oslo'],
    ['Copenhagen', 55.6761, 12.5683, 'Europe/Copenhagen'],
    ['Warsaw', 52.2297, 21.0122, 'Europe/Warsaw'],
    ['Moscow', 55.7558, 37.6173, 'Europe/Moscow'],
    // North America
    ['New York', 40.7128, -74.0060, 'America/New_York'],
    ['New Jersey (Edison)', 40.5187, -74.4121, 'America/New_York'],
    ['Boston', 42.3601, -71.0589, 'America/New_York'],
    ['Washington DC', 38.9072, -77.0369, 'America/New_York'],
    ['Atlanta', 33.7490, -84.3880, 'America/New_York'],
    ['Chicago', 41.8781, -87.6298, 'America/Chicago'],
    ['Dallas', 32.7767, -96.7970, 'America/Chicago'],
    ['Houston', 29.7604, -95.3698, 'America/Chicago'],
    ['Austin', 30.2672, -97.7431, 'America/Chicago'],
    ['Denver', 39.7392, -104.9903, 'America/Denver'],
    ['Phoenix', 33.4484, -112.0740, 'America/Phoenix'],
    ['Los Angeles', 34.0522, -118.2437, 'America/Los_Angeles'],
    ['San Francisco', 37.7749, -122.4194, 'America/Los_Angeles'],
    ['Seattle', 47.6062, -122.3321, 'America/Los_Angeles'],
    ['Toronto', 43.6532, -79.3832, 'America/Toronto'],
    ['Vancouver', 49.2827, -123.1207, 'America/Vancouver'],
    ['Calgary', 51.0447, -114.0719, 'America/Edmonton'],
    ['Montreal', 45.5017, -73.5673, 'America/Toronto'],
    ['Mexico City', 19.4326, -99.1332, 'America/Mexico_City'],
    // Gulf / Africa / South America
    ['Nairobi', -1.2921, 36.8219, 'Africa/Nairobi'],
    ['Johannesburg', -26.2041, 28.0473, 'Africa/Johannesburg'],
    ['Lagos', 6.5244, 3.3792, 'Africa/Lagos'],
    ['Cairo', 30.0444, 31.2357, 'Africa/Cairo'],
    ['Port Louis', -20.1609, 57.5012, 'Indian/Mauritius'],
    ['Sao Paulo', -23.5505, -46.6333, 'America/Sao_Paulo'],
    ['Buenos Aires', -34.6037, -58.3816, 'America/Argentina/Buenos_Aires'],
    // wider Asia / Middle East / Central Asia
    ['Kabul', 34.5553, 69.2075, 'Asia/Kabul'],
    ['Islamabad', 33.6844, 73.0479, 'Asia/Karachi'],
    ['Multan', 30.1575, 71.5249, 'Asia/Karachi'],
    ['Faisalabad', 31.4180, 73.0790, 'Asia/Karachi'],
    ['Rawalpindi', 33.5651, 73.0169, 'Asia/Karachi'],
    ['Peshawar', 34.0150, 71.5249, 'Asia/Karachi'],
    ['Quetta', 30.1830, 66.9980, 'Asia/Karachi'],
    ['Chittagong', 22.3569, 91.7832, 'Asia/Dhaka'],
    ['Thimphu', 27.4728, 89.6390, 'Asia/Thimphu'],
    ['Male', 4.1755, 73.5093, 'Asia/Male'],
    ['Yangon', 16.8661, 96.1951, 'Asia/Yangon'],
    ['Jakarta', -6.2088, 106.8456, 'Asia/Jakarta'],
    ['Manila', 14.5995, 120.9842, 'Asia/Manila'],
    ['Hanoi', 21.0278, 105.8342, 'Asia/Ho_Chi_Minh'],
    ['Ho Chi Minh City', 10.8231, 106.6297, 'Asia/Ho_Chi_Minh'],
    ['Taipei', 25.0330, 121.5654, 'Asia/Taipei'],
    ['Seoul', 37.5665, 126.9780, 'Asia/Seoul'],
    ['Shanghai', 31.2304, 121.4737, 'Asia/Shanghai'],
    ['Beijing', 39.9042, 116.4074, 'Asia/Shanghai'],
    ['Osaka', 34.6937, 135.5023, 'Asia/Tokyo'],
    ['Kyoto', 35.0116, 135.7681, 'Asia/Tokyo'],
    ['Abu Dhabi', 24.4539, 54.3773, 'Asia/Dubai'],
    ['Sharjah', 25.3463, 55.4209, 'Asia/Dubai'],
    ['Jeddah', 21.4858, 39.1925, 'Asia/Riyadh'],
    ['Mecca', 21.3891, 39.8579, 'Asia/Riyadh'],
    ['Medina', 24.5247, 39.5692, 'Asia/Riyadh'],
    ['Istanbul', 41.0082, 28.9784, 'Europe/Istanbul'],
    ['Tehran', 35.6892, 51.3890, 'Asia/Tehran'],
    ['Baghdad', 33.3152, 44.3661, 'Asia/Baghdad'],
    ['Beirut', 33.8938, 35.5018, 'Asia/Beirut'],
    ['Amman', 31.9454, 35.9284, 'Asia/Amman'],
    ['Baku', 40.4093, 49.8671, 'Asia/Baku'],
    ['Tashkent', 41.2995, 69.2401, 'Asia/Tashkent'],
    ['Almaty', 43.2220, 76.8512, 'Asia/Almaty'],
    ['Tbilisi', 41.7151, 44.8271, 'Asia/Tbilisi'],
    // wider Europe
    ['Munich', 48.1351, 11.5820, 'Europe/Berlin'],
    ['Hamburg', 53.5511, 9.9937, 'Europe/Berlin'],
    ['Cologne', 50.9375, 6.9603, 'Europe/Berlin'],
    ['Stuttgart', 48.7758, 9.1829, 'Europe/Berlin'],
    ['Dusseldorf', 51.2277, 6.7735, 'Europe/Berlin'],
    ['Milan', 45.4642, 9.1900, 'Europe/Rome'],
    ['Naples', 40.8518, 14.2681, 'Europe/Rome'],
    ['Barcelona', 41.3874, 2.1686, 'Europe/Madrid'],
    ['Valencia', 39.4699, -0.3763, 'Europe/Madrid'],
    ['Seville', 37.3891, -5.9845, 'Europe/Madrid'],
    ['Malaga', 36.7213, -4.4214, 'Europe/Madrid'],
    ['Porto', 41.1579, -8.6291, 'Europe/Lisbon'],
    ['Glasgow', 55.8642, -4.2518, 'Europe/London'],
    ['Edinburgh', 55.9533, -3.1883, 'Europe/London'],
    ['Leeds', 53.8008, -1.5491, 'Europe/London'],
    ['Liverpool', 53.4084, -2.9916, 'Europe/London'],
    ['Bristol', 51.4545, -2.5879, 'Europe/London'],
    ['Belfast', 54.5973, -5.9301, 'Europe/London'],
    ['Lyon', 45.7640, 4.8357, 'Europe/Paris'],
    ['Marseille', 43.2965, 5.3698, 'Europe/Paris'],
    ['Nice', 43.7102, 7.2620, 'Europe/Paris'],
    ['Rotterdam', 51.9244, 4.4777, 'Europe/Amsterdam'],
    ['The Hague', 52.0705, 4.3007, 'Europe/Amsterdam'],
    ['Vienna', 48.2082, 16.3738, 'Europe/Berlin'],
    ['Prague', 50.0755, 14.4378, 'Europe/Berlin'],
    ['Budapest', 47.4979, 19.0402, 'Europe/Berlin'],
    ['Athens', 37.9838, 23.7275, 'Europe/Athens'],
    ['Helsinki', 60.1699, 24.9384, 'Europe/Helsinki'],
    ['Gothenburg', 57.7089, 11.9746, 'Europe/Stockholm'],
    ['Malmo', 55.6050, 13.0038, 'Europe/Stockholm'],
    ['Geneva', 46.2044, 6.1432, 'Europe/Zurich'],
    ['Antwerp', 51.2194, 4.4025, 'Europe/Brussels'],
    ['Luxembourg', 49.6116, 6.1319, 'Europe/Brussels'],
    ['Kyiv', 50.4501, 30.5234, 'Europe/Kyiv'],
    ['Bucharest', 44.4268, 26.1025, 'Europe/Bucharest'],
    ['Sofia', 42.6977, 23.3219, 'Europe/Sofia'],
    ['Belgrade', 44.7866, 20.4489, 'Europe/Belgrade'],
    ['Zagreb', 45.8150, 15.9819, 'Europe/Zagreb'],
    ['Ljubljana', 46.0569, 14.5058, 'Europe/Ljubljana'],
    ['Bratislava', 48.1486, 17.1077, 'Europe/Bratislava'],
    // wider Africa
    ['Tunis', 36.8065, 10.1815, 'Africa/Tunis'],
    ['Algiers', 36.7538, 3.0588, 'Africa/Algiers'],
    ['Accra', 5.6037, -0.1870, 'Africa/Accra'],
    ['Addis Ababa', 9.0320, 38.7469, 'Africa/Addis_Ababa'],
    ['Dar es Salaam', -6.7924, 39.2083, 'Africa/Dar_es_Salaam'],
    ['Kampala', 0.3476, 32.5825, 'Africa/Kampala'],
    ['Kigali', -1.9403, 29.8739, 'Africa/Kigali'],
    ['Cape Town', -33.9249, 18.4241, 'Africa/Johannesburg'],
    ['Durban', -29.8587, 31.0218, 'Africa/Johannesburg'],
    // wider Americas
    ['Miami', 25.7617, -80.1918, 'America/New_York'],
    ['Orlando', 28.5383, -81.3792, 'America/New_York'],
    ['Philadelphia', 39.9526, -75.1652, 'America/New_York'],
    ['Pittsburgh', 40.4406, -79.9959, 'America/New_York'],
    ['Detroit', 42.3314, -83.0458, 'America/Detroit'],
    ['Minneapolis', 44.9778, -93.2650, 'America/Chicago'],
    ['St. Louis', 38.6270, -90.1994, 'America/Chicago'],
    ['Kansas City', 39.0997, -94.5786, 'America/Chicago'],
    ['Salt Lake City', 40.7608, -111.8910, 'America/Denver'],
    ['San Diego', 32.7157, -117.1611, 'America/Los_Angeles'],
    ['Sacramento', 38.5816, -121.4944, 'America/Los_Angeles'],
    ['Portland', 45.5152, -122.6784, 'America/Los_Angeles'],
    ['Las Vegas', 36.1699, -115.1398, 'America/Los_Angeles'],
    ['San Jose', 37.3382, -121.8863, 'America/Los_Angeles'],
    ['San Antonio', 29.4241, -98.4936, 'America/Chicago'],
    ['Anchorage', 61.2181, -149.9003, 'America/Anchorage'],
    ['Honolulu', 21.3069, -157.8583, 'Pacific/Honolulu'],
    ['Ottawa', 45.4215, -75.6972, 'America/Toronto'],
    ['Winnipeg', 49.8951, -97.1384, 'America/Winnipeg'],
    ['Quebec City', 46.8139, -71.2080, 'America/Toronto'],
    ['Halifax', 44.6488, -63.5752, 'America/Halifax'],
    ['Rio de Janeiro', -22.9068, -43.1729, 'America/Sao_Paulo'],
    ['Belo Horizonte', -19.9167, -43.9345, 'America/Sao_Paulo'],
    ['Brasilia', -15.7939, -47.8828, 'America/Sao_Paulo'],
    ['Lima', -12.0464, -77.0428, 'America/Lima'],
    ['Bogota', 4.7110, -74.0721, 'America/Bogota'],
    ['Caracas', 10.4806, -66.9036, 'America/Caracas'],
    ['Montevideo', -34.9011, -56.1645, 'America/Montevideo'],
    ['Quito', -0.1807, -78.4678, 'America/Guayaquil'],
    // wider Oceania
    ['Canberra', -35.2809, 149.1300, 'Australia/Sydney'],
    ['Adelaide', -34.9285, 138.6007, 'Australia/Adelaide'],
    ['Gold Coast', -28.0167, 153.4000, 'Australia/Brisbane'],
    ['Newcastle', -32.9283, 151.7817, 'Australia/Sydney'],
    ['Hobart', -42.8821, 147.3272, 'Australia/Hobart'],
    ['Darwin', -12.4634, 130.8456, 'Australia/Darwin'],
    ['Wellington', -41.2865, 174.7762, 'Pacific/Auckland'],
    ['Christchurch', -43.5321, 172.6362, 'Pacific/Auckland'],
    ['Suva', -18.1416, 178.4419, 'Pacific/Fiji']
  ];

  /** Standard (winter) offsets in minutes, per zone. */
  const STANDARD = {
    'Asia/Kolkata': 330, 'Asia/Kathmandu': 345, 'Asia/Colombo': 330, 'Asia/Dhaka': 360,
    'Asia/Karachi': 300, 'Asia/Dubai': 240, 'Asia/Muscat': 240, 'Asia/Qatar': 180,
    'Asia/Riyadh': 180, 'Asia/Kuwait': 180, 'Asia/Singapore': 480, 'Asia/Kuala_Lumpur': 480,
    'Asia/Bangkok': 420, 'Asia/Hong_Kong': 480, 'Asia/Tokyo': 540,
    'Australia/Sydney': 600, 'Australia/Melbourne': 600, 'Australia/Brisbane': 600,
    'Australia/Perth': 480, 'Pacific/Auckland': 720,
    'Europe/London': 0, 'Europe/Dublin': 0, 'Europe/Paris': 60, 'Europe/Berlin': 60,
    'Europe/Amsterdam': 60, 'Europe/Brussels': 60, 'Europe/Rome': 60, 'Europe/Madrid': 60,
    'Europe/Lisbon': 0, 'Europe/Zurich': 60, 'Europe/Stockholm': 60, 'Europe/Oslo': 60,
    'Europe/Copenhagen': 60, 'Europe/Warsaw': 60, 'Europe/Moscow': 180,
    'America/New_York': -300, 'America/Chicago': -360, 'America/Denver': -420,
    'America/Phoenix': -420, 'America/Los_Angeles': -480, 'America/Toronto': -300,
    'America/Vancouver': -480, 'America/Edmonton': -420, 'America/Mexico_City': -360,
    'Africa/Nairobi': 180, 'Africa/Johannesburg': 120, 'Africa/Lagos': 60, 'Africa/Cairo': 120,
    'Indian/Mauritius': 240, 'America/Sao_Paulo': -180, 'America/Argentina/Buenos_Aires': -180,
    // wider world
    'Asia/Thimphu': 360, 'Asia/Male': 300, 'Asia/Yangon': 390, 'Asia/Jakarta': 420,
    'Asia/Ho_Chi_Minh': 420, 'Asia/Manila': 480, 'Asia/Seoul': 540, 'Asia/Shanghai': 480,
    'Asia/Taipei': 480, 'Asia/Kabul': 270, 'Asia/Tehran': 210, 'Asia/Baghdad': 180,
    'Asia/Beirut': 120, 'Asia/Amman': 180, 'Asia/Baku': 240, 'Asia/Tashkent': 300,
    'Asia/Almaty': 300, 'Asia/Tbilisi': 240,
    'Europe/Istanbul': 180, 'Europe/Athens': 120, 'Europe/Helsinki': 120, 'Europe/Kyiv': 120,
    'Europe/Bucharest': 120, 'Europe/Sofia': 120, 'Europe/Belgrade': 60, 'Europe/Zagreb': 60,
    'Europe/Ljubljana': 60, 'Europe/Bratislava': 60,
    'Africa/Tunis': 60, 'Africa/Algiers': 60, 'Africa/Accra': 0, 'Africa/Addis_Ababa': 180,
    'Africa/Dar_es_Salaam': 180, 'Africa/Kampala': 180, 'Africa/Kigali': 120,
    'America/Detroit': -240, 'America/Anchorage': -540, 'America/Winnipeg': -360,
    'America/Halifax': -240, 'America/Lima': -300, 'America/Bogota': -300,
    'America/Caracas': -240, 'America/Montevideo': -180, 'America/Guayaquil': -300,
    'Pacific/Honolulu': -600, 'Pacific/Fiji': 720,
    'Australia/Adelaide': 570, 'Australia/Hobart': 600, 'Australia/Darwin': 570
  };

  /** Zones whose DST rule we encode. */
  const DST_RULE = {
    'Europe/London': 'EU', 'Europe/Dublin': 'EU', 'Europe/Paris': 'EU', 'Europe/Berlin': 'EU',
    'Europe/Amsterdam': 'EU', 'Europe/Brussels': 'EU', 'Europe/Rome': 'EU', 'Europe/Madrid': 'EU',
    'Europe/Zurich': 'EU', 'Europe/Stockholm': 'EU', 'Europe/Oslo': 'EU', 'Europe/Copenhagen': 'EU',
    'Europe/Warsaw': 'EU', 'Europe/Lisbon': 'EU',
    'Europe/Athens': 'EU', 'Europe/Helsinki': 'EU', 'Europe/Kyiv': 'EU', 'Europe/Bucharest': 'EU',
    'Europe/Sofia': 'EU', 'Europe/Belgrade': 'EU', 'Europe/Zagreb': 'EU', 'Europe/Ljubljana': 'EU',
    'Europe/Bratislava': 'EU', 'Asia/Beirut': 'EU',
    'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US',
    'America/Toronto': 'US', 'America/Vancouver': 'US', 'America/Edmonton': 'US',
    'America/Detroit': 'US', 'America/Anchorage': 'US', 'America/Winnipeg': 'US', 'America/Halifax': 'US',
    'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU',
    'Australia/Adelaide': 'AU', 'Australia/Hobart': 'AU',
    'Pacific/Auckland': 'NZ'
  };

  /**
   * Expanded offline gazetteer (GeoNames-derived, ~3,900 further places).
   * Curated rows always win on a name collision, and every imported zone is
   * checked against STANDARD above so no generated city can carry an unknown
   * or guessed offset. In the browser js/vendor/city-atlas.js loads first;
   * in Node the same file is required directly.
   */
  const EXTRA = (function () {
    let list = [];
    if (typeof process !== 'undefined' && process.env && process.env.SATYA_BUILD_ATLAS) list = [];
    else if (typeof module === 'object' && module.exports) {
      try { list = require('./vendor/city-atlas.js'); } catch (_) { list = []; }
    } else if (root.SatyaCityAtlas) list = root.SatyaCityAtlas;
    return Array.isArray(list) ? list : [];
  })();
  const seen = new Set(CURATED.map(c => c[0].toLowerCase()));
  const CITIES = CURATED.slice();
  for (const row of EXTRA) {
    if (!row || typeof row[0] !== 'string') continue;
    const key = row[0].toLowerCase();
    if (seen.has(key) || STANDARD[row[3]] === undefined) continue;
    if (!(row[1] >= -90 && row[1] <= 90 && row[2] >= -180 && row[2] <= 180)) continue;
    seen.add(key);
    CITIES.push(row);
  }

  const n = v => Number(v);

  /** nth (1-based) weekday of a month, e.g. 2nd Sunday of March. */
  function nthWeekday(year, month, weekday, nth) {
    const first = new Date(Date.UTC(year, month, 1));
    const offset = (weekday - first.getUTCDay() + 7) % 7;
    return Date.UTC(year, month, 1 + offset + (nth - 1) * 7);
  }

  /** Last weekday of a month. */
  function lastWeekday(year, month, weekday) {
    const last = new Date(Date.UTC(year, month + 1, 0));
    const back = (last.getUTCDay() - weekday + 7) % 7;
    return Date.UTC(year, month, last.getUTCDate() - back);
  }

  /**
   * UTC offset in minutes for a zone at an instant.
   * @param {string} zoneId e.g. 'Europe/London'
   * @param {number} utcMs
   */
  function offsetFor(zoneId, utcMs) {
    const std = STANDARD[zoneId];
    if (std === undefined) throw new Error('Unknown time zone: ' + zoneId);
    const rule = DST_RULE[zoneId];
    if (!rule) return std;
    const d = new Date(utcMs);
    const year = d.getUTCFullYear();

    if (rule === 'EU') {
      // Britain ran permanent summer time ("British Standard Time", UTC+1)
      // from 27 October 1968 to 31 October 1971 — a real trap for 1969–71 births.
      if (zoneId === 'Europe/London' || zoneId === 'Europe/Dublin') {
        const bstStart = Date.UTC(1968, 9, 27);
        const bstEnd = Date.UTC(1971, 9, 31);
        if (utcMs >= bstStart && utcMs < bstEnd) return std + 60;
      }
      const start = lastWeekday(year, 2, 0) + 1 * HOUR;   // last Sun Mar, 01:00 UTC
      const end = lastWeekday(year, 9, 0) + 1 * HOUR;     // last Sun Oct, 01:00 UTC
      return utcMs >= start && utcMs < end ? std + 60 : std;
    }
    if (rule === 'US') {
      const start = year >= 2007 ? nthWeekday(year, 2, 0, 2) : nthWeekday(year, 3, 0, 1);
      const end = year >= 2007 ? nthWeekday(year, 10, 0, 1) : lastWeekday(year, 9, 0);
      // transitions happen at 02:00 local; using 07:00–09:00 UTC standard-ish window is enough for a birth time
      const startUtc = start + (2 - std / 60) * HOUR;
      const endUtc = end + (2 - (std + 60) / 60) * HOUR;
      return utcMs >= startUtc && utcMs < endUtc ? std + 60 : std;
    }
    if (rule === 'AU') {
      const start = nthWeekday(year, 9, 0, 1) + (2 - std / 60) * HOUR;   // 1st Sun Oct, 02:00 local
      const end = nthWeekday(year, 3, 0, 1) + (3 - (std + 60) / 60) * HOUR; // 1st Sun Apr, 03:00 DST local
      return utcMs >= start || utcMs < end ? std + 60 : std;
    }
    if (rule === 'NZ') {
      const start = lastWeekday(year, 8, 0) + (2 - std / 60) * HOUR;
      const end = nthWeekday(year, 3, 0, 1) + (3 - (std + 60) / 60) * HOUR;
      return utcMs >= start || utcMs < end ? std + 60 : std;
    }
    return std;
  }

  /**
   * Offset for a *local* wall-clock birth time. The offset depends on the instant,
   * so this converges: guess with the standard offset, then re-evaluate.
   * @param {string} zoneId
   * @param {string} localDateTime 'YYYY-MM-DDTHH:MM'
   */
  function offsetForLocal(zoneId, localDateTime) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(localDateTime || '');
    if (!m) throw new Error('Invalid local date/time: ' + localDateTime);
    const [, y, mo, d, h, mi] = m.map(n);
    const wall = Date.UTC(y, mo - 1, d, h, mi);
    let offset = STANDARD[zoneId] === undefined ? 0 : STANDARD[zoneId];
    for (let i = 0; i < 3; i++) {
      const next = offsetFor(zoneId, wall - offset * 60000);
      if (next === offset) break;
      offset = next;
    }
    return offset;
  }

  function city(name) {
    const hit = CITIES.find(c => c[0].toLowerCase() === String(name || '').toLowerCase());
    if (!hit) return null;
    return { name: hit[0], latitude: hit[1], longitude: hit[2], zoneId: hit[3], utcOffsetMinutes: STANDARD[hit[3]], region: hit[4] || '' };
  }

  function search(query, limit) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return CITIES.slice(0, limit || 8).map(c => city(c[0]));
    return CITIES
      .filter(c => c[0].toLowerCase().includes(q))
      .slice(0, limit || 8)
      .map(c => city(c[0]));
  }

  /** True when the zone was on daylight saving at that local time. */
  function isDst(zoneId, localDateTime) {
    const std = STANDARD[zoneId];
    if (std === undefined) return false;
    return offsetForLocal(zoneId, localDateTime) !== std;
  }

  return {
    CITIES, STANDARD, DST_RULE,
    city, search, offsetFor, offsetForLocal, isDst,
    nthWeekday, lastWeekday,
    total: CITIES.length, curatedTotal: CURATED.length,
    note: 'Offsets are computed per birth date, including daylight saving, so a 1971 London birth gets +60 when Britain was on BST rather than the standard +0.'
  };
});
