import { LOCAL_FOOD_DB } from './src/utils/foodDatabase';

const ids = LOCAL_FOOD_DB.map(f => f.id);
const uniqueIds = new Set(ids);

if (ids.length !== uniqueIds.size) {
    console.error('Duplicate IDs found in food database!');
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    console.error('Duplicates:', Array.from(new Set(duplicates)));
    process.exit(1);
} else {
    console.log('All food IDs are unique.');
    console.log(`Total items in database: ${ids.length}`);
}
