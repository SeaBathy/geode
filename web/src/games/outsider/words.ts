// Categories and words for the party games. Plain, everyday words anyone can talk about. All original lists.
export const CATEGORIES: Record<string, string[]> = {
  Animals: ["lion", "penguin", "giraffe", "shark", "kangaroo", "owl", "elephant", "snail", "dolphin", "spider", "horse", "tiger", "frog", "bee", "octopus", "camel", "crocodile", "rabbit", "bat", "parrot"],
  Food: ["pizza", "banana", "pancake", "popcorn", "sushi", "ice cream", "toast", "spaghetti", "watermelon", "cheese", "burger", "soup", "chocolate", "egg", "carrot", "pie", "lemon", "noodles", "cake", "salad"],
  "At home": ["fridge", "pillow", "toaster", "mirror", "bathtub", "sofa", "clock", "lamp", "curtains", "stairs", "toothbrush", "washing machine", "doorbell", "rug", "kettle", "candle", "laptop", "umbrella", "blanket", "window"],
  Places: ["beach", "airport", "library", "hospital", "zoo", "desert", "jungle", "cinema", "castle", "farm", "school", "museum", "volcano", "island", "bakery", "space station", "campsite", "train station", "playground", "swimming pool"],
  Jobs: ["teacher", "pilot", "chef", "doctor", "firefighter", "farmer", "dentist", "astronaut", "builder", "artist", "police officer", "nurse", "baker", "plumber", "vet", "magician", "lifeguard", "postman", "scientist", "hairdresser"],
  Sports: ["football", "tennis", "swimming", "skiing", "boxing", "golf", "surfing", "cycling", "basketball", "bowling", "skateboarding", "running", "fishing", "dancing", "climbing", "karate", "rowing", "cricket", "darts", "ice skating"],
  "Things outside": ["rainbow", "cloud", "tree", "puddle", "snowman", "bridge", "kite", "fountain", "mountain", "river", "moon", "traffic light", "bench", "flower", "fence", "sun", "storm", "wave", "rock", "leaf"],
  Transport: ["bicycle", "rocket", "submarine", "helicopter", "bus", "sailboat", "tractor", "skateboard", "hot air balloon", "train", "taxi", "canoe", "motorbike", "ambulance", "scooter", "ship", "plane", "truck", "horse and cart", "cable car"],
  "Things you wear": ["hat", "sock", "glove", "scarf", "boots", "sunglasses", "watch", "raincoat", "pyjamas", "crown", "helmet", "apron", "belt", "swimsuit", "tie", "backpack", "ring", "slippers", "mask", "cape"],
  Feelings: ["happy", "scared", "bored", "excited", "sleepy", "angry", "surprised", "proud", "nervous", "silly", "hungry", "lonely", "grumpy", "calm", "shy", "jealous", "tired", "confused", "brave", "cold"],
  Actions: ["sneezing", "juggling", "swimming", "knitting", "brushing teeth", "climbing a ladder", "eating spaghetti", "walking a dog", "playing guitar", "taking a selfie", "skipping", "ironing", "sweeping", "fishing", "painting a wall", "riding a horse", "typing", "yawning", "hula hoop", "rowing a boat"],
};
export const CATEGORY_NAMES = Object.keys(CATEGORIES);
