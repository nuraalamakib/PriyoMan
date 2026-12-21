/**
 * Complete Bangladesh Administrative Hierarchy
 * All 8 Divisions & all 64 Districts with popular Upazilas / Areas.
 */
export interface DistrictData {
  name: string;
  areas: string[];
}

export interface DivisionData {
  name: string;
  districts: DistrictData[];
}

export const BANGLADESH_DIVISIONS: DivisionData[] = [
  {
    name: 'Dhaka',
    districts: [
      {
        name: 'Dhaka',
        areas: [
          'Mirpur', 'Dhanmondi', 'Uttara', 'Gulshan', 'Banani', 'Badda', 'Mohammadpur',
          'Motijheel', 'Bashundhara R/A', 'Khilgaon', 'Rampura', 'Farmgate', 'Tejgaon',
          'Shantinagar', 'Malibagh', 'Moghbazar', 'Paltan', 'Wari', 'Jatrabari', 'Demra',
          'Lalbagh', 'Keraniganj', 'Savar', 'Ashulia', 'Dhamrai', 'Nawabganj', 'Dohar',
        ],
      },
      { name: 'Gazipur', areas: ['Gazipur Sadar', 'Tongi', 'Kaliakair', 'Kaliganj', 'Kapasia', 'Sreepur'] },
      { name: 'Narayanganj', areas: ['Narayanganj Sadar', 'Fatullah', 'Siddhirganj', 'Bandar', 'Rupganj', 'Sonargaon', 'Araihazar'] },
      { name: 'Kishoreganj', areas: ['Bhairab', 'Kishoreganj Sadar', 'Kuliarchar', 'Bajitpur', 'Katiadi', 'Karimganj', 'Tarail', 'Hossainpur', 'Pakundia', 'Nikli', 'Itna', 'Mithamain', 'Austagram'] },
      { name: 'Narsingdi', areas: ['Narsingdi Sadar', 'Belabo', 'Monohardi', 'Palash', 'Raipura', 'Shibpur'] },
      { name: 'Tangail', areas: ['Tangail Sadar', 'Basail', 'Bhuapur', 'Delduar', 'Ghatail', 'Gopalpur', 'Kalihati', 'Madhupur', 'Mirzapur', 'Nagarpur', 'Sakhipur', 'Dhanbari'] },
      { name: 'Manikganj', areas: ['Manikganj Sadar', 'Singair', 'Shivalaya', 'Saturia', 'Harirampur', 'Ghior', 'Daulatpur'] },
      { name: 'Munshiganj', areas: ['Munshiganj Sadar', 'Gazaria', 'Lohajang', 'Sirajdikhan', 'Sreenagar', 'Tongibari'] },
      { name: 'Faridpur', areas: ['Faridpur Sadar', 'Alfadanga', 'Bhanga', 'Boalmari', 'Charbhadrasan', 'Madhukhali', 'Nagarkanda', 'Sadarpur', 'Saltha'] },
      { name: 'Gopalganj', areas: ['Gopalganj Sadar', 'Kashiani', 'Kotalipara', 'Muksudpur', 'Tungipara'] },
      { name: 'Madaripur', areas: ['Madaripur Sadar', 'Kalkini', 'Rajoir', 'Shibchar', 'Dasar'] },
      { name: 'Rajbari', areas: ['Rajbari Sadar', 'Baliakandi', 'Goalandaghat', 'Pangsha', 'Kalukhali'] },
      { name: 'Shariatpur', areas: ['Shariatpur Sadar', 'Bhedarganj', 'Damudya', 'Gosairhat', 'Naria', 'Zajira'] },
    ],
  },
  {
    name: 'Chattogram',
    districts: [
      { name: 'Chattogram', areas: ['Agrabad', 'Nasirabad', 'Panchlaish', 'GEC Circle', 'Khulshi', 'Halishahar', 'Chawkbazar', 'Kotwali', 'Pahartali', 'Patenga', 'Sitakunda', 'Hathazari', 'Raozan', 'Patiya', 'Mirsharai', 'Boalkhali', 'Anwara', 'Lohagara'] },
      { name: 'Brahmanbaria', areas: ['Ashuganj', 'Brahmanbaria Sadar', 'Akhaura', 'Bancharampur', 'Kasba', 'Nabinagar', 'Nasirnagar', 'Sarail', 'Bijoynagar'] },
      { name: "Cox's Bazar", areas: ["Cox's Bazar Sadar", 'Chakaria', 'Teknaf', 'Ukhia', 'Ramu', 'Maheshkhali', 'Pekua', 'Kutubdia'] },
      { name: 'Cumilla', areas: ['Cumilla Sadar', 'Daudkandi', 'Chandina', 'Laksam', 'Debidwar', 'Muradnagar', 'Burichang', 'Barura', 'Chauddagram', 'Homna', 'Nangalkot'] },
      { name: 'Chandpur', areas: ['Chandpur Sadar', 'Faridganj', 'Haimchar', 'Haziganj', 'Kachua', 'Matlab North', 'Matlab South', 'Shahrasti'] },
      { name: 'Feni', areas: ['Feni Sadar', 'Chhagalnaiya', 'Daganbhuiyan', 'Parshuram', 'Sonagazi', 'Fulgazi'] },
      { name: 'Noakhali', areas: ['Maijdee', 'Noakhali Sadar', 'Begumganj', 'Chatkhil', 'Companiganj', 'Hatiya', 'Senbagh', 'Sonaimuri', 'Subarnachar'] },
      { name: 'Lakshmipur', areas: ['Lakshmipur Sadar', 'Raipur', 'Ramganj', 'Ramgati', 'Kamalnagar'] },
      { name: 'Bandarban', areas: ['Bandarban Sadar', 'Lama', 'Alikadam', 'Naikhongchhari', 'Rowangchhari', 'Ruma', 'Thanchi'] },
      { name: 'Khagrachhari', areas: ['Khagrachhari Sadar', 'Dighinala', 'Lakshmichhari', 'Mahalchhari', 'Manikchhari', 'Matiranga', 'Panchhari', 'Ramgarh'] },
      { name: 'Rangamati', areas: ['Rangamati Sadar', 'Baghaichhari', 'Barkal', 'Kaptai', 'Kawkhali', 'Langadu', 'Naniarchar', 'Rajasthali', 'Belaichhari', 'Juraichhari'] },
    ],
  },
  {
    name: 'Sylhet',
    districts: [
      { name: 'Sylhet', areas: ['Sylhet Sadar', 'Zindabazar', 'Amberkhana', 'Subid Bazar', 'Uposhohor', 'Beanibazar', 'Bishwanath', 'Companiganj', 'Fenchuganj', 'Golapganj', 'Gowainghat', 'Jaintiapur', 'Kanaighat', 'Osmani Nagar', 'Zakiganj'] },
      { name: 'Moulvibazar', areas: ['Moulvibazar Sadar', 'Sreemangal', 'Kamalganj', 'Kulaura', 'Barlekha', 'Juri', 'Rajnagar'] },
      { name: 'Habiganj', areas: ['Habiganj Sadar', 'Madhabpur', 'Chunarughat', 'Bahubal', 'Baniachong', 'Lakhai', 'Nabiganj', 'Shayestaganj', 'Ajmiriganj'] },
      { name: 'Sunamganj', areas: ['Sunamganj Sadar', 'Chhatak', 'Jagannathpur', 'Derai', 'Dharamapasha', 'Dowarabazar', 'Jamalganj', 'Shantiganj', 'Tahirpur', 'Bishwamvarpur', 'Sulla'] },
    ],
  },
  {
    name: 'Rajshahi',
    districts: [
      { name: 'Rajshahi', areas: ['Rajshahi Sadar', 'Boalia', 'Motihar', 'Rajpara', 'Shah Makhdum', 'Bagha', 'Bagmara', 'Charghat', 'Durgapur', 'Godagari', 'Mohanpur', 'Paba', 'Puthia', 'Tanore'] },
      { name: 'Bogura', areas: ['Bogura Sadar', 'Sherpur', 'Shibganj', 'Adamdighi', 'Dhunat', 'Dhupchanchia', 'Gabtali', 'Kahaloo', 'Nandigram', 'Sariakandi', 'Shajahanpur', 'Sonatala'] },
      { name: 'Pabna', areas: ['Pabna Sadar', 'Ishwardi', 'Bera', 'Atgharia', 'Bhangura', 'Chatmohar', 'Faridpur', 'Santhia', 'Sujanagar'] },
      { name: 'Sirajganj', areas: ['Sirajganj Sadar', 'Belkuchi', 'Chauhali', 'Kamarkhanda', 'Kazipur', 'Raiganj', 'Shahjadpur', 'Tarash', 'Ullapara'] },
      { name: 'Naogaon', areas: ['Naogaon Sadar', 'Atrai', 'Badalgachhi', 'Dhamoirhat', 'Manda', 'Mahadebpur', 'Niamatpur', 'Patnitala', 'Porsha', 'Raninagar', 'Sapahar'] },
      { name: 'Natore', areas: ['Natore Sadar', 'Bagatipara', 'Baraigram', 'Gurudaspur', 'Lalpur', 'Singra', 'Naldanga'] },
      { name: 'Chapainawabganj', areas: ['Chapainawabganj Sadar', 'Bholahat', 'Gomastapur', 'Nachole', 'Shibganj'] },
      { name: 'Joypurhat', areas: ['Joypurhat Sadar', 'Akkelpur', 'Kalai', 'Khetlal', 'Panchbibi'] },
    ],
  },
  {
    name: 'Khulna',
    districts: [
      { name: 'Khulna', areas: ['Khulna Sadar', 'Sonadanga', 'Khalishpur', 'Daulatpur', 'Batiaghata', 'Dacope', 'Dumuria', 'Dighalia', 'Koyra', 'Paikgachha', 'Phultala', 'Rupsa', 'Terokhada'] },
      { name: 'Jashore', areas: ['Jashore Sadar', 'Abhaynagar', 'Bagherpara', 'Chaugachha', 'Jhikargachha', 'Keshabpur', 'Manirampur', 'Sharsha'] },
      { name: 'Satkhira', areas: ['Satkhira Sadar', 'Assasuni', 'Debhata', 'Kalaroa', 'Kaliganj', 'Shyamnagar', 'Tala'] },
      { name: 'Kushtia', areas: ['Kushtia Sadar', 'Bheramara', 'Daulatpur', 'Khoksa', 'Kumarkhali', 'Mirpur'] },
      { name: 'Bagerhat', areas: ['Bagerhat Sadar', 'Chitalmari', 'Fakirhat', 'Kachua', 'Mollahat', 'Mongla', 'Morrelganj', 'Rampal', 'Sarankhola'] },
      { name: 'Jhenaidah', areas: ['Jhenaidah Sadar', 'Harinakundu', 'Kaliganj', 'Kotchandpur', 'Maheshpur', 'Shailkupa'] },
      { name: 'Chuadanga', areas: ['Chuadanga Sadar', 'Alamdanga', 'Damurhuda', 'Jibannagar'] },
      { name: 'Magura', areas: ['Magura Sadar', 'Mohammadpur', 'Shalikha', 'Sreepur'] },
      { name: 'Meherpur', areas: ['Meherpur Sadar', 'Gangni', 'Mujibnagar'] },
      { name: 'Narail', areas: ['Narail Sadar', 'Kalia', 'Lohagara'] },
    ],
  },
  {
    name: 'Barishal',
    districts: [
      { name: 'Barishal', areas: ['Barishal Sadar', 'Agailjhara', 'Babuganj', 'Bakerganj', 'Banaripara', 'Gaurnadi', 'Hizla', 'Mehendiganj', 'Muladi', 'Wazirpur'] },
      { name: 'Patuakhali', areas: ['Patuakhali Sadar', 'Bauphal', 'Dashmina', 'Dumki', 'Galachipa', 'Kalapara', 'Mirzaganj', 'Rangabali'] },
      { name: 'Bhola', areas: ['Bhola Sadar', 'Burhanuddin', 'Char Fasson', 'Daulatkhan', 'Lalmohan', 'Manpura', 'Tazumuddin'] },
      { name: 'Pirojpur', areas: ['Pirojpur Sadar', 'Bhandaria', 'Kawkhali', 'Mathbaria', 'Nazirpur', 'Nesarabad', 'Zianagar'] },
      { name: 'Jhalokati', areas: ['Jhalokati Sadar', 'Kathalia', 'Nalchity', 'Rajapur'] },
      { name: 'Barguna', areas: ['Barguna Sadar', 'Amtali', 'Bamna', 'Betagi', 'Patharghata', 'Taltali'] },
    ],
  },
  {
    name: 'Rangpur',
    districts: [
      { name: 'Rangpur', areas: ['Rangpur Sadar', 'Badarganj', 'Gangachara', 'Kaunia', 'Mithapukur', 'Pirgachha', 'Pirganj', 'Taraganj'] },
      { name: 'Dinajpur', areas: ['Dinajpur Sadar', 'Birampur', 'Birganj', 'Biral', 'Bochaganj', 'Chirirbandar', 'Fulbari', 'Ghoraghat', 'Hakimpur', 'Kaharole', 'Khansama', 'Nawabganj', 'Parbatipur'] },
      { name: 'Gaibandha', areas: ['Gaibandha Sadar', 'Fulchhari', 'Gobindaganj', 'Palashbari', 'Sadullapur', 'Saghata', 'Sundarganj'] },
      { name: 'Kurigram', areas: ['Kurigram Sadar', 'Bhurungamari', 'Char Rajibpur', 'Chilmari', 'Phulbari', 'Nageshwari', 'Rajarhat', 'Raomari', 'Ulipur'] },
      { name: 'Lalmonirhat', areas: ['Lalmonirhat Sadar', 'Aditmari', 'Hatibandha', 'Kaliganj', 'Patgram'] },
      { name: 'Nilphamari', areas: ['Nilphamari Sadar', 'Dimla', 'Domar', 'Jaldhaka', 'Kishoreganj', 'Saidpur'] },
      { name: 'Panchagarh', areas: ['Panchagarh Sadar', 'Atwari', 'Boda', 'Debiganj', 'Tetulia'] },
      { name: 'Thakurgaon', areas: ['Thakurgaon Sadar', 'Baliadangi', 'Haripur', 'Pirganj', 'Ranisankail'] },
    ],
  },
  {
    name: 'Mymensingh',
    districts: [
      { name: 'Mymensingh', areas: ['Mymensingh Sadar', 'Bhaluka', 'Dhobaura', 'Fulbaria', 'Gaffargaon', 'Gauripur', 'Haluaghat', 'Ishwarganj', 'Muktagachha', 'Nandail', 'Phulpur', 'Trishal', 'Tara Khanda'] },
      { name: 'Jamalpur', areas: ['Jamalpur Sadar', 'Baksiganj', 'Dewanganj', 'Islampur', 'Madarganj', 'Melandaha', 'Sarishabari'] },
      { name: 'Netrokona', areas: ['Netrokona Sadar', 'Atpara', 'Barhatta', 'Durgapur', 'Kalmakanda', 'Kendua', 'Khaliajuri', 'Madan', 'Mohanganj', 'Purbadhala'] },
      { name: 'Sherpur', areas: ['Sherpur Sadar', 'Jhenaigati', 'Nakla', 'Nalitabari', 'Sreebardi'] },
    ],
  },
];
